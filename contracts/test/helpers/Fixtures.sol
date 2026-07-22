// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {MockUSDC} from "../../src/mocks/MockUSDC.sol";
import {ProtocolController} from "../../src/ProtocolController.sol";
import {AgentRegistry} from "../../src/AgentRegistry.sol";
import {CreditOracle} from "../../src/CreditOracle.sol";
import {LiquidityPool} from "../../src/LiquidityPool.sol";
import {CreditLine} from "../../src/CreditLine.sol";
import {RepaymentRouter} from "../../src/RepaymentRouter.sol";
import {FacilitatorSettler} from "../../src/FacilitatorSettler.sol";
import {IProtocolController} from "../../src/interfaces/IProtocolController.sol";
import {ICreditOracle} from "../../src/interfaces/ICreditOracle.sol";

/// @notice Deploys the full Slate stack against MockUSDC for unit/integration
/// tests, plus a fork-mode helper wired against the real Arc Testnet USDC
/// interface for a live-shape smoke test.
abstract contract Fixtures is Test {
    MockUSDC internal usdc;
    ProtocolController internal controller;
    AgentRegistry internal registry;
    CreditOracle internal oracle;
    LiquidityPool internal pool;
    CreditLine internal creditLine;
    RepaymentRouter internal router;
    FacilitatorSettler internal settler;

    address internal admin = makeAddr("admin");
    address internal keeper = makeAddr("keeper");

    function setUpFixtures() internal {
        vm.startPrank(admin);

        usdc = new MockUSDC();
        controller = new ProtocolController(admin);
        registry = new AgentRegistry(address(controller));
        oracle = new CreditOracle(address(controller));
        pool = new LiquidityPool(usdc, address(controller));
        creditLine = new CreditLine(address(controller), address(registry), address(oracle), address(pool));
        router = new RepaymentRouter(address(usdc), address(creditLine), address(registry));
        settler = new FacilitatorSettler(address(usdc), address(router));

        pool.setCreditLine(address(creditLine));
        creditLine.setRouter(address(router));
        controller.grantRole(controller.KEEPER_ROLE(), keeper);
        // CreditLine calls registry.setFrozen/setDelinquent on the keeper's behalf,
        // so the registry sees CreditLine itself as msg.sender and needs the role too.
        controller.grantRole(controller.KEEPER_ROLE(), address(creditLine));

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

        vm.stopPrank();
    }

    function registerAgent(address wallet) internal returns (uint256 agentId) {
        vm.prank(wallet);
        agentId = registry.register(wallet, "ipfs://meta", "https://agent.example/endpoint");
    }

    function seedScore(uint256 agentId, uint16 score, uint96 limit, uint8 rating) internal {
        uint256[] memory ids = new uint256[](1);
        ids[0] = agentId;
        ICreditOracle.Score[] memory scores = new ICreditOracle.Score[](1);
        scores[0] =
            ICreditOracle.Score({score: score, limit: limit, rating: rating, memoHash: keccak256("memo"), epoch: 0});

        vm.prank(keeper);
        oracle.postScores(ids, scores);
    }

    function fundLP(address lp, uint256 amount) internal {
        usdc.mint(lp, amount);
        vm.startPrank(lp);
        usdc.approve(address(pool), amount);
        pool.deposit(amount, lp);
        vm.stopPrank();
    }

    /// @dev Selects a fork against the real Arc Testnet. Requires ARC_RPC_URL
    /// to be reachable; intended for the fork-mode smoke test only.
    function forkArc() internal returns (uint256 forkId) {
        string memory rpc = vm.envOr("ARC_RPC_URL", string("https://rpc.testnet.arc.network"));
        forkId = vm.createSelectFork(rpc);
    }

    /// @dev Builds a domain separator from MockUSDC's own eip712Domain() output
    /// rather than hardcoding it — matches how the facilitator's own
    /// domain-resolution logic reads it live in TS.
    function usdcDomainSeparator() internal view returns (bytes32) {
        (, string memory name, string memory version, uint256 chainId, address verifyingContract,,) =
            usdc.eip712Domain();
        return keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256(bytes(name)),
                keccak256(bytes(version)),
                chainId,
                verifyingContract
            )
        );
    }

    function signReceiveAuthorization(
        uint256 signerKey,
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce
    ) internal view returns (uint8 v, bytes32 r, bytes32 s) {
        bytes32 structHash = keccak256(
            abi.encode(usdc.RECEIVE_WITH_AUTHORIZATION_TYPEHASH(), from, to, value, validAfter, validBefore, nonce)
        );
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", usdcDomainSeparator(), structHash));
        (v, r, s) = vm.sign(signerKey, digest);
    }
}
