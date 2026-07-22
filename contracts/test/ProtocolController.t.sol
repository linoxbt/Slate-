// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {ProtocolController} from "../src/ProtocolController.sol";
import {IProtocolController} from "../src/interfaces/IProtocolController.sol";

contract ProtocolControllerTest is Test {
    ProtocolController controller;

    address admin = makeAddr("admin");
    address keeper = makeAddr("keeper");
    address pauser = makeAddr("pauser");
    address stranger = makeAddr("stranger");

    function setUp() public {
        controller = new ProtocolController(admin);
    }

    function test_admin_canGrantKeeperRole() public {
        bytes32 keeperRole = controller.KEEPER_ROLE();
        vm.prank(admin);
        controller.grantRole(keeperRole, keeper);
        assertTrue(controller.hasRole(keeperRole, keeper));
    }

    function test_nonAdmin_cannotGrantRole() public {
        bytes32 keeperRole = controller.KEEPER_ROLE();
        vm.prank(stranger);
        vm.expectRevert();
        controller.grantRole(keeperRole, keeper);
    }

    function test_setRiskParams_onlyAdmin() public {
        IProtocolController.RiskParams memory p = _defaultParams();
        vm.prank(admin);
        controller.setRiskParams(p);

        IProtocolController.RiskParams memory got = controller.params();
        assertEq(got.baseRateRay, p.baseRateRay);
        assertEq(got.concentrationCapBps, p.concentrationCapBps);
    }

    function test_setRiskParams_revertsForNonAdmin() public {
        vm.prank(stranger);
        vm.expectRevert();
        controller.setRiskParams(_defaultParams());
    }

    function test_setTrancheCap_onlyAdmin() public {
        vm.prank(admin);
        controller.setTrancheCap(0, 100_000e6);
        assertEq(controller.trancheCap(0), 100_000e6);
    }

    function test_setTrancheCap_revertsForNonAdmin() public {
        vm.prank(stranger);
        vm.expectRevert();
        controller.setTrancheCap(0, 100_000e6);
    }

    function test_pause_onlyPauser() public {
        bytes32 pauserRole = controller.PAUSER_ROLE();
        vm.prank(admin);
        controller.grantRole(pauserRole, pauser);

        vm.prank(pauser);
        controller.pause();
        assertTrue(controller.paused());

        vm.prank(pauser);
        controller.unpause();
        assertFalse(controller.paused());
    }

    function test_pause_revertsForNonPauser() public {
        vm.prank(stranger);
        vm.expectRevert();
        controller.pause();
    }

    function test_riskParamsUpdated_eventEmitted() public {
        IProtocolController.RiskParams memory p = _defaultParams();
        vm.expectEmit(false, false, false, true);
        emit IProtocolController.RiskParamsUpdated(p);

        vm.prank(admin);
        controller.setRiskParams(p);
    }

    function _defaultParams() internal pure returns (IProtocolController.RiskParams memory) {
        return IProtocolController.RiskParams({
            baseRateRay: 0.04e27,
            slope1Ray: 0.07e27,
            slope2Ray: 0.6e27,
            optimalUtilRay: 0.8e27,
            reserveFactorRay: 0.1e27,
            protocolFeeRay: 0,
            concentrationCapBps: 3500,
            delinquencyGraceEpochs: 3
        });
    }
}
