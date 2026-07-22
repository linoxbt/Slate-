// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";

interface ILiquidityPool is IERC4626 {
    event Borrowed(uint256 amount, address to);
    event Repaid(uint256 principal, uint256 interest);
    event LossRealized(uint256 amount);

    function setCreditLine(address creditLine) external;

    function borrow(uint256 amount, address to) external;
    function repay(uint256 principal, uint256 interest) external;
    function realizeLoss(uint256 amount) external;

    function supplyRate() external view returns (uint256);
    function borrowRate() external view returns (uint256);
    function totalBorrowed() external view returns (uint256);
    function borrowIndexRay() external view returns (uint256);
    function reserveBalance() external view returns (uint256);

    /// @notice Live-projected borrowIndexRay as of right now (not just as of
    /// the last mutating call) — CreditLine reads this for per-position debt.
    function currentIndex() external view returns (uint256);
    /// @notice Live-projected totalBorrowed as of right now.
    function currentTotalBorrowed() external view returns (uint256);
}
