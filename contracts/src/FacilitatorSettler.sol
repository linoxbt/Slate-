// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IEIP3009} from "./interfaces/IEIP3009.sol";
import {IRepaymentRouter} from "./interfaces/IRepaymentRouter.sol";
import {Errors} from "./libraries/Errors.sol";

/// @notice The atomic on-chain settlement path for the facilitator: pulls a
/// customer's EIP-3009-authorized USDC payment and routes it through
/// RepaymentRouter in a single transaction — funds never sit anywhere except
/// transiently within this one call, satisfying the "never hold custody
/// longer than the atomic split" requirement without any off-chain custody.
///
/// @dev `agentId` is not part of the EIP-3009 signed message (the signature
/// only binds from/to/value/validAfter/validBefore/nonce per the standard),
/// so whoever submits this transaction chooses the routing. This is a
/// documented trust boundary, not a bug: the facilitator is the only
/// intended submitter, and it already knows which agent's paid endpoint the
/// customer hit before it ever builds this call.
contract FacilitatorSettler {
    using SafeERC20 for IERC20;

    IERC20 public immutable usdc;
    IRepaymentRouter public immutable router;

    event Settled(uint256 indexed agentId, address indexed from, uint256 value);

    constructor(address usdc_, address router_) {
        usdc = IERC20(usdc_);
        router = IRepaymentRouter(router_);
    }

    function settleAndRoute(
        uint256 agentId,
        address from,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external {
        if (value == 0) revert Errors.ZeroAmount();

        IEIP3009(address(usdc))
            .receiveWithAuthorization(from, address(this), value, validAfter, validBefore, nonce, v, r, s);
        usdc.forceApprove(address(router), value);
        router.receiveAndSplit(agentId, value);

        emit Settled(agentId, from, value);
    }
}
