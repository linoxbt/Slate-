// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {ProtocolController} from "../src/ProtocolController.sol";
import {AgentRegistry} from "../src/AgentRegistry.sol";
import {Errors} from "../src/libraries/Errors.sol";

contract AgentRegistryTest is Test {
    ProtocolController controller;
    AgentRegistry registry;

    address admin = makeAddr("admin");
    address keeper = makeAddr("keeper");
    address agentWallet = makeAddr("agentWallet");
    address stranger = makeAddr("stranger");

    function setUp() public {
        controller = new ProtocolController(admin);
        registry = new AgentRegistry(address(controller));

        bytes32 keeperRole = controller.KEEPER_ROLE();
        vm.prank(admin);
        controller.grantRole(keeperRole, keeper);
    }

    function _register() internal returns (uint256 id) {
        vm.prank(agentWallet);
        id = registry.register(agentWallet, "ipfs://meta", "https://a.example");
    }

    function test_register_onlySelf() public {
        uint256 id = _register();
        assertEq(id, 1);
        assertEq(registry.agentIdOf(agentWallet), 1);
        assertTrue(registry.isActive(id));
    }

    function test_register_revertsIfCallerIsNotWallet() public {
        vm.prank(stranger);
        vm.expectRevert(Errors.NotAgentOwner.selector);
        registry.register(agentWallet, "ipfs://meta", "https://a.example");
    }

    function test_setEndpoint_onlyOwner() public {
        uint256 id = _register();

        vm.prank(agentWallet);
        registry.setEndpoint(id, "https://new.example");

        (,, string memory endpoint,,,) = registry.agents(id);
        assertEq(endpoint, "https://new.example");
    }

    function test_setEndpoint_revertsForNonOwner() public {
        uint256 id = _register();

        vm.prank(stranger);
        vm.expectRevert(Errors.NotAgentOwner.selector);
        registry.setEndpoint(id, "https://new.example");
    }

    function test_setFrozen_onlyKeeper() public {
        uint256 id = _register();

        vm.prank(keeper);
        registry.setFrozen(id, true);
        assertFalse(registry.isActive(id));
    }

    function test_setFrozen_revertsForNonKeeper() public {
        uint256 id = _register();

        vm.prank(stranger);
        vm.expectRevert(Errors.NotKeeper.selector);
        registry.setFrozen(id, true);
    }

    function test_setDelinquent_onlyKeeper() public {
        uint256 id = _register();

        vm.prank(keeper);
        registry.setDelinquent(id, true);

        (,,,,, bool delinquent) = registry.agents(id);
        assertTrue(delinquent);
    }

    function test_setDelinquent_revertsForNonKeeper() public {
        uint256 id = _register();

        vm.prank(stranger);
        vm.expectRevert(Errors.NotKeeper.selector);
        registry.setDelinquent(id, true);
    }

    function test_isActive_falseForUnregisteredAgent() public view {
        assertFalse(registry.isActive(999));
    }
}
