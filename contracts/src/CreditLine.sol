// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {ICreditLine} from "./interfaces/ICreditLine.sol";
import {IAgentRegistry} from "./interfaces/IAgentRegistry.sol";
import {ICreditOracle} from "./interfaces/ICreditOracle.sol";
import {ILiquidityPool} from "./interfaces/ILiquidityPool.sol";
import {IProtocolController} from "./interfaces/IProtocolController.sol";
import {Errors} from "./libraries/Errors.sol";

/// @notice Orchestrates per-agent debt positions: draws against CreditOracle's
/// posted limit, pulls liquidity from LiquidityPool, and settles repayments
/// forwarded by RepaymentRouter. Position.principal/indexSnapshot follow the
/// same index-ratio accounting as LiquidityPool.borrowIndexRay so a position's
/// currentDebt always reflects growth purely since its own last touch.
contract CreditLine is ICreditLine, ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// @dev A score older than this many epochs is considered stale and blocks draws.
    uint64 internal constant MAX_SCORE_AGE_EPOCHS = 2;
    uint16 internal constant DEFAULT_SKIM_BPS = 5000;
    bytes32 internal constant ADMIN_ROLE = bytes32(0);

    IProtocolController public immutable controller;
    IAgentRegistry public immutable registry;
    ICreditOracle public immutable oracle;
    ILiquidityPool public immutable pool;
    IERC20 public immutable usdc;

    address public router;
    mapping(uint256 => Position) public positions;

    modifier onlyKeeper() {
        if (!controller.hasRole(controller.KEEPER_ROLE(), msg.sender)) revert Errors.NotKeeper();
        _;
    }

    modifier onlyRouter() {
        if (msg.sender != router) revert Errors.NotRouter();
        _;
    }

    modifier whenNotPaused() {
        if (controller.paused()) revert Errors.Paused();
        _;
    }

    constructor(address controller_, address registry_, address oracle_, address pool_) {
        controller = IProtocolController(controller_);
        registry = IAgentRegistry(registry_);
        oracle = ICreditOracle(oracle_);
        pool = ILiquidityPool(pool_);
        usdc = IERC20(ILiquidityPool(pool_).asset());
    }

    /// @notice One-time post-deploy wiring: RepaymentRouter doesn't exist yet
    /// when CreditLine is deployed, so its address is set here instead.
    function setRouter(address router_) external {
        if (!controller.hasRole(ADMIN_ROLE, msg.sender)) revert Errors.NotKeeper();
        router = router_;
    }

    function draw(uint256 agentId, uint256 amount) external whenNotPaused nonReentrant {
        if (amount == 0) revert Errors.ZeroAmount();
        if (!registry.isActive(agentId)) revert Errors.AgentFrozen();
        if (!oracle.isFresh(agentId, MAX_SCORE_AGE_EPOCHS)) revert Errors.StaleScore();

        uint256 debtNow = currentDebt(agentId);
        uint256 limit = oracle.limitOf(agentId);
        if (debtNow + amount > limit) revert Errors.OverLimit();

        IAgentRegistry.Agent memory agent = registry.getAgent(agentId);
        pool.borrow(amount, agent.wallet);

        // Re-settle against the pool's post-accrual index so any interest
        // accrued by the borrow() call above is captured in the new baseline.
        uint256 freshDebtNow = currentDebt(agentId);
        uint256 indexNow = pool.currentIndex();

        Position storage pos = positions[agentId];
        // Safe: bounded above by oracle.limitOf's uint96 range, checked via OverLimit above.
        // forge-lint: disable-next-line(unsafe-typecast)
        pos.principal = uint128(freshDebtNow + amount);
        pos.indexSnapshot = indexNow;
        if (!pos.active) {
            pos.openedAt = uint64(block.timestamp);
            pos.skimBps = DEFAULT_SKIM_BPS;
            pos.active = true;
        }

        emit Drawn(agentId, amount, pos.principal);
    }

    function repay(uint256 agentId, uint256 amount) external onlyRouter nonReentrant {
        if (amount == 0) revert Errors.ZeroAmount();
        Position storage pos = positions[agentId];
        if (!pos.active) revert Errors.PositionInactive();

        usdc.safeTransferFrom(msg.sender, address(this), amount);

        uint256 debtBefore = currentDebt(agentId);
        uint256 accruedInterest = debtBefore > pos.principal ? debtBefore - pos.principal : 0;
        uint256 interestPaid = amount >= accruedInterest ? accruedInterest : amount;
        uint256 principalPaid = amount - interestPaid;

        usdc.safeTransfer(address(pool), amount);
        pool.repay(principalPaid, interestPaid);

        // Recompute against the fresh post-accrual index before finalizing.
        uint256 debtAfter = currentDebt(agentId);
        uint256 newDebt = debtAfter > amount ? debtAfter - amount : 0;

        // Safe: newDebt <= debtAfter, itself derived from a prior uint128 principal.
        // forge-lint: disable-next-line(unsafe-typecast)
        pos.principal = uint128(newDebt);
        pos.indexSnapshot = pool.currentIndex();
        if (newDebt == 0) {
            pos.active = false;
        }

        emit Repaid(agentId, principalPaid, interestPaid, newDebt);
    }

    function freeze(uint256 agentId) external onlyKeeper {
        registry.setFrozen(agentId, true);
        emit Frozen(agentId);
    }

    function liquidate(uint256 agentId) external onlyKeeper nonReentrant {
        Position storage pos = positions[agentId];
        if (!pos.active) revert Errors.PositionInactive();

        uint256 loss = currentDebt(agentId);
        pool.realizeLoss(loss);
        registry.setDelinquent(agentId, true);

        pos.active = false;
        pos.principal = 0;

        emit Liquidated(agentId, loss);
    }

    function setSkim(uint256 agentId, uint16 bps) external onlyKeeper {
        positions[agentId].skimBps = bps;
    }

    function currentDebt(uint256 agentId) public view returns (uint256) {
        Position storage pos = positions[agentId];
        if (!pos.active || pos.principal == 0) return 0;
        uint256 indexNow = pool.currentIndex();
        return (uint256(pos.principal) * indexNow) / pos.indexSnapshot;
    }

    function health(uint256 agentId) external view returns (uint256 utilBps) {
        uint256 limit = oracle.limitOf(agentId);
        if (limit == 0) return 0;
        return (currentDebt(agentId) * 10_000) / limit;
    }

    function getPosition(uint256 agentId) external view returns (Position memory) {
        return positions[agentId];
    }
}
