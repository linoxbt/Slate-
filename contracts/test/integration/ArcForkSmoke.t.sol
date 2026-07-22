// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Fixtures} from "../helpers/Fixtures.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";

/// @notice Best-effort smoke test against the real Arc Testnet: confirms the
/// real USDC ERC-20 interface address matches the assumed 6-decimal shape.
/// Not required for "done" — skipped gracefully if the RPC is unreachable.
contract ArcForkSmokeTest is Fixtures {
    address internal constant REAL_USDC = 0x3600000000000000000000000000000000000000;

    function test_arcTestnetUsdc_has6Decimals() public {
        try this.selectForkAndReadDecimals() returns (uint8 decimals) {
            assertEq(decimals, 6);
        } catch {
            emit log("ArcForkSmokeTest: Arc Testnet RPC unreachable, skipping (best-effort only)");
        }
    }

    function selectForkAndReadDecimals() external returns (uint8) {
        forkArc();
        return IERC20Metadata(REAL_USDC).decimals();
    }
}
