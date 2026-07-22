// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice The one EIP-3009 function FacilitatorSettler needs. Real Arc USDC
/// implements the full standard; this interface only declares the slice used.
interface IEIP3009 {
    function receiveWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external;
}
