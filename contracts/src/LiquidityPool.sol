// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {ILiquidityPool} from "./interfaces/ILiquidityPool.sol";
import {IProtocolController} from "./interfaces/IProtocolController.sol";
import {InterestMath} from "./libraries/InterestMath.sol";
import {Errors} from "./libraries/Errors.sol";

/// @notice ERC-4626 USDC vault. LPs deposit/withdraw against a share price that
/// grows with accrued borrower interest; CreditLine draws against and repays
/// into this pool. Operates exclusively on the 6-decimal USDC ERC-20 interface
/// — never Arc's 18-decimal native gas token.
contract LiquidityPool is ERC4626, ILiquidityPool, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 internal constant SECONDS_PER_YEAR = 365 days;
    /// @dev Equal to OZ AccessControl.DEFAULT_ADMIN_ROLE (bytes32(0)); IAccessControl
    /// doesn't expose a getter for it, so it's inlined here for the one-time wiring call.
    bytes32 internal constant ADMIN_ROLE = bytes32(0);

    IProtocolController public immutable controller;
    address public creditLine;

    uint256 public totalBorrowed;
    uint256 public borrowIndexRay = InterestMath.RAY;
    uint256 public lastAccrual;
    uint256 public reserveBalance;

    modifier onlyCreditLine() {
        if (msg.sender != creditLine) revert Errors.NotRouter();
        _;
    }

    constructor(IERC20 asset_, address controller_) ERC20("Slate USDC LP", "slUSDC") ERC4626(asset_) {
        controller = IProtocolController(controller_);
        lastAccrual = block.timestamp;
    }

    /// @notice One-time post-deploy wiring: CreditLine doesn't exist yet when
    /// the pool is deployed, so its address is set here instead of the constructor.
    function setCreditLine(address creditLine_) external {
        if (!controller.hasRole(ADMIN_ROLE, msg.sender)) revert Errors.NotKeeper();
        creditLine = creditLine_;
    }

    function borrow(uint256 amount, address to) external onlyCreditLine nonReentrant {
        if (amount == 0) revert Errors.ZeroAmount();
        _accrue();
        uint256 idle = IERC20(asset()).balanceOf(address(this));
        if (amount > idle) revert Errors.OverLimit();
        totalBorrowed += amount;
        IERC20(asset()).safeTransfer(to, amount);
        emit Borrowed(amount, to);
    }

    /// @notice Assumes `principal + interest` USDC has already been transferred
    /// to this contract by the caller (CreditLine) before this call.
    function repay(uint256 principal, uint256 interest) external onlyCreditLine nonReentrant {
        _accrue();
        uint256 total = principal + interest;
        totalBorrowed = total > totalBorrowed ? 0 : totalBorrowed - total;
        emit Repaid(principal, interest);
    }

    function realizeLoss(uint256 amount) external onlyCreditLine nonReentrant {
        _accrue();
        uint256 fromReserve = amount > reserveBalance ? reserveBalance : amount;
        reserveBalance -= fromReserve;
        uint256 remaining = amount - fromReserve;
        totalBorrowed = remaining > totalBorrowed ? 0 : totalBorrowed - remaining;
        emit LossRealized(amount);
    }

    function supplyRate() external view returns (uint256) {
        IProtocolController.RiskParams memory p = controller.params();
        uint256 supply = _supplyBase();
        uint256 util = InterestMath.utilization(totalBorrowed, supply);
        uint256 rate = InterestMath.borrowRate(util, p.baseRateRay, p.slope1Ray, p.slope2Ray, p.optimalUtilRay);
        uint256 netOfReserve = InterestMath.rayMul(rate, InterestMath.RAY - p.reserveFactorRay);
        return InterestMath.rayMul(netOfReserve, util);
    }

    function borrowRate() public view returns (uint256) {
        IProtocolController.RiskParams memory p = controller.params();
        uint256 util = InterestMath.utilization(totalBorrowed, _supplyBase());
        return InterestMath.borrowRate(util, p.baseRateRay, p.slope1Ray, p.slope2Ray, p.optimalUtilRay);
    }

    /// @dev LP-claimable assets: idle balance plus outstanding borrower debt
    /// (live-projected, not just the last-accrued stored value), excluding the
    /// protocol's reserve cut (which is not owed to LPs). Live-projecting here
    /// keeps ERC4626 share pricing accurate even when no mutating call has
    /// touched the pool since time last passed.
    function totalAssets() public view virtual override(ERC4626, IERC4626) returns (uint256) {
        uint256 idle = IERC20(asset()).balanceOf(address(this));
        uint256 liveBorrowed = currentTotalBorrowed();
        uint256 liveReserve = reserveBalance + _pendingReserveCut(liveBorrowed);
        uint256 gross = idle + liveBorrowed;
        return gross > liveReserve ? gross - liveReserve : 0;
    }

    /// @notice The borrow index as of right now, projecting any interest that
    /// would accrue between `lastAccrual` and `block.timestamp` without
    /// mutating state. CreditLine reads this (not the raw stored
    /// `borrowIndexRay`) so per-position debt is always live, not just
    /// fresh-as-of-the-last-mutating-call.
    function currentIndex() public view returns (uint256) {
        uint256 dt = block.timestamp - lastAccrual;
        if (dt == 0 || totalBorrowed == 0) return borrowIndexRay;
        uint256 ratePerSec = borrowRate() / SECONDS_PER_YEAR;
        return InterestMath.accrue(borrowIndexRay, ratePerSec, dt);
    }

    /// @notice `totalBorrowed` live-projected to right now (see `currentIndex`).
    function currentTotalBorrowed() public view returns (uint256) {
        if (totalBorrowed == 0) return 0;
        uint256 newIndex = currentIndex();
        if (newIndex == borrowIndexRay) return totalBorrowed;
        return InterestMath.rayMul(totalBorrowed, InterestMath.rayDiv(newIndex, borrowIndexRay));
    }

    function _pendingReserveCut(uint256 liveBorrowed) internal view returns (uint256) {
        uint256 pendingInterest = liveBorrowed > totalBorrowed ? liveBorrowed - totalBorrowed : 0;
        if (pendingInterest == 0) return 0;
        IProtocolController.RiskParams memory p = controller.params();
        return InterestMath.rayMul(pendingInterest, p.reserveFactorRay);
    }

    function _supplyBase() internal view returns (uint256) {
        return IERC20(asset()).balanceOf(address(this)) + totalBorrowed;
    }

    function _accrue() internal {
        // forge-lint: disable-next-line(block-timestamp)
        if (block.timestamp == lastAccrual) return;
        if (totalBorrowed == 0) {
            lastAccrual = block.timestamp;
            return;
        }

        uint256 newIndex = currentIndex();
        uint256 newTotalBorrowed = currentTotalBorrowed();
        uint256 interest = newTotalBorrowed - totalBorrowed;

        IProtocolController.RiskParams memory p = controller.params();
        reserveBalance += InterestMath.rayMul(interest, p.reserveFactorRay);
        totalBorrowed = newTotalBorrowed;
        borrowIndexRay = newIndex;
        lastAccrual = block.timestamp;
    }

    function _deposit(address caller, address receiver, uint256 assets, uint256 shares) internal override {
        _accrue();
        super._deposit(caller, receiver, assets, shares);
    }

    function _withdraw(address caller, address receiver, address owner, uint256 assets, uint256 shares)
        internal
        override
    {
        _accrue();
        super._withdraw(caller, receiver, owner, assets, shares);
    }
}
