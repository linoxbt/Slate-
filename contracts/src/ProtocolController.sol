// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IProtocolController} from "./interfaces/IProtocolController.sol";

/// @notice Access control root and global risk-parameter store for the Slate
/// protocol. Every other contract checks KEEPER_ROLE/PAUSER_ROLE or reads
/// RiskParams/trancheCap against this contract.
contract ProtocolController is IProtocolController, AccessControl, Pausable {
    bytes32 public constant KEEPER_ROLE = keccak256("KEEPER_ROLE");
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");

    RiskParams private _params;
    mapping(uint8 => uint96) public trancheCap;

    constructor(address admin) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    function setRiskParams(RiskParams calldata p) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _params = p;
        emit RiskParamsUpdated(p);
    }

    function setTrancheCap(uint8 rating, uint96 cap) external onlyRole(DEFAULT_ADMIN_ROLE) {
        trancheCap[rating] = cap;
    }

    function pause() external onlyRole(PAUSER_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(PAUSER_ROLE) {
        _unpause();
    }

    function paused() public view override(IProtocolController, Pausable) returns (bool) {
        return super.paused();
    }

    function params() external view returns (RiskParams memory) {
        return _params;
    }

    function supportsInterface(bytes4 interfaceId) public view override(AccessControl) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
