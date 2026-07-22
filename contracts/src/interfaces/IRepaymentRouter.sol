// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice The one RepaymentRouter function FacilitatorSettler needs.
interface IRepaymentRouter {
    function receiveAndSplit(uint256 agentId, uint256 grossAmount) external;
}
