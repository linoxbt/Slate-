// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script} from "forge-std/Script.sol";
import {ProtocolController} from "../src/ProtocolController.sol";
import {IProtocolController} from "../src/interfaces/IProtocolController.sol";

/// @notice Sets initial risk parameters and per-rating tranche caps. Run once
/// after Deploy.s.sol, passing the freshly deployed ProtocolController address
/// via PROTOCOL_CONTROLLER_ADDRESS.
contract SeedConfig is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address controllerAddr = vm.envAddress("PROTOCOL_CONTROLLER_ADDRESS");
        ProtocolController controller = ProtocolController(controllerAddr);

        vm.startBroadcast(deployerKey);

        controller.setRiskParams(
            IProtocolController.RiskParams({
                baseRateRay: 0.04e27,
                slope1Ray: 0.07e27,
                slope2Ray: 0.6e27,
                optimalUtilRay: 0.8e27,
                reserveFactorRay: 0.1e27,
                protocolFeeRay: 0,
                concentrationCapBps: 3500,
                delinquencyGraceEpochs: 3
            })
        );

        // Rating ordinals per packages/shared/src/rating.ts RATING_BAND_ORDER:
        // 0=A1 1=A2 2=A3 3=B1 4=B2 5=C1 6=C2 7=D
        controller.setTrancheCap(0, 500_000e6); // A1
        controller.setTrancheCap(1, 350_000e6); // A2
        controller.setTrancheCap(2, 250_000e6); // A3
        controller.setTrancheCap(3, 150_000e6); // B1
        controller.setTrancheCap(4, 75_000e6); // B2
        controller.setTrancheCap(5, 35_000e6); // C1
        controller.setTrancheCap(6, 15_000e6); // C2
        controller.setTrancheCap(7, 0); // D — frozen, no credit

        vm.stopBroadcast();
    }
}
