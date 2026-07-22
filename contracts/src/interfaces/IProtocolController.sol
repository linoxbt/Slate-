// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";

interface IProtocolController is IAccessControl {
    struct RiskParams {
        uint256 baseRateRay;
        uint256 slope1Ray;
        uint256 slope2Ray;
        uint256 optimalUtilRay;
        uint256 reserveFactorRay;
        uint256 protocolFeeRay;
        uint16 concentrationCapBps;
        uint64 delinquencyGraceEpochs;
    }

    event RiskParamsUpdated(RiskParams p);

    function KEEPER_ROLE() external view returns (bytes32);
    function PAUSER_ROLE() external view returns (bytes32);

    function setRiskParams(RiskParams calldata p) external;
    function setTrancheCap(uint8 rating, uint96 cap) external;
    function pause() external;
    function unpause() external;
    function paused() external view returns (bool);

    function params() external view returns (RiskParams memory);
    function trancheCap(uint8 rating) external view returns (uint96);
}
