// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ProtocolController} from "../src/ProtocolController.sol";
import {AgentRegistry} from "../src/AgentRegistry.sol";
import {CreditOracle} from "../src/CreditOracle.sol";
import {LiquidityPool} from "../src/LiquidityPool.sol";
import {CreditLine} from "../src/CreditLine.sol";
import {RepaymentRouter} from "../src/RepaymentRouter.sol";
import {FacilitatorSettler} from "../src/FacilitatorSettler.sol";

/// @notice Deploys the full Slate stack to Arc Testnet and wires it together.
/// Run via `pnpm deploy:contracts` (chains this script + script/sync-addresses.mjs).
contract Deploy is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);
        address keeper = vm.envAddress("KEEPER_ADDRESS");
        address usdc = vm.envAddress("USDC_ADDRESS");

        vm.startBroadcast(deployerKey);

        ProtocolController controller = new ProtocolController(deployer);
        AgentRegistry registry = new AgentRegistry(address(controller));
        CreditOracle oracle = new CreditOracle(address(controller));
        LiquidityPool pool = new LiquidityPool(IERC20(usdc), address(controller));
        CreditLine creditLine = new CreditLine(address(controller), address(registry), address(oracle), address(pool));
        RepaymentRouter router = new RepaymentRouter(usdc, address(creditLine), address(registry));
        FacilitatorSettler settler = new FacilitatorSettler(usdc, address(router));

        // Post-deploy wiring: pool/creditLine can't reference each other (or the
        // router) in their constructors since they're deployed in sequence.
        pool.setCreditLine(address(creditLine));
        creditLine.setRouter(address(router));

        controller.grantRole(controller.KEEPER_ROLE(), keeper);
        // CreditLine calls registry.setFrozen/setDelinquent on the keeper's behalf,
        // so the registry sees CreditLine itself as msg.sender and needs the role too.
        controller.grantRole(controller.KEEPER_ROLE(), address(creditLine));

        vm.stopBroadcast();

        console2.log("PROTOCOL_CONTROLLER:", address(controller));
        console2.log("AGENT_REGISTRY:", address(registry));
        console2.log("CREDIT_ORACLE:", address(oracle));
        console2.log("LIQUIDITY_POOL:", address(pool));
        console2.log("CREDIT_LINE:", address(creditLine));
        console2.log("REPAYMENT_ROUTER:", address(router));
        console2.log("FACILITATOR_SETTLER:", address(settler));
    }
}
