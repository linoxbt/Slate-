// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {ICreditLine} from "./interfaces/ICreditLine.sol";
import {IAgentRegistry} from "./interfaces/IAgentRegistry.sol";
import {Errors} from "./libraries/Errors.sol";

/// @notice Last link in the earnings flow: receives an agent's gross settled
/// earnings, skims the configured share toward its outstanding CreditLine
/// debt, and forwards the remainder to the agent's wallet.
contract RepaymentRouter is ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable usdc;
    ICreditLine public immutable creditLine;
    IAgentRegistry public immutable registry;

    event EarningsRouted(uint256 indexed agentId, uint256 gross, uint256 skim, uint256 forwarded);

    constructor(address usdc_, address creditLine_, address registry_) {
        usdc = IERC20(usdc_);
        creditLine = ICreditLine(creditLine_);
        registry = IAgentRegistry(registry_);
    }

    function receiveAndSplit(uint256 agentId, uint256 grossAmount) external nonReentrant {
        if (grossAmount == 0) revert Errors.ZeroAmount();
        usdc.safeTransferFrom(msg.sender, address(this), grossAmount);

        uint256 debt = creditLine.currentDebt(agentId);
        ICreditLine.Position memory pos = creditLine.getPosition(agentId);

        uint256 skim = (grossAmount * pos.skimBps) / 10_000;
        if (skim > debt) skim = debt;
        uint256 forwarded = grossAmount - skim;

        if (skim > 0) {
            usdc.safeIncreaseAllowance(address(creditLine), skim);
            creditLine.repay(agentId, skim);
        }

        if (forwarded > 0) {
            address wallet = registry.getAgent(agentId).wallet;
            usdc.safeTransfer(wallet, forwarded);
        }

        emit EarningsRouted(agentId, grossAmount, skim, forwarded);
    }
}
