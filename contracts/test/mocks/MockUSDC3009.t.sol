// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Fixtures} from "../helpers/Fixtures.sol";

contract MockUSDC3009Test is Fixtures {
    uint256 internal payerKey = 0xA11CE;
    address internal payer;
    address internal recipient = makeAddr("recipient");

    function setUp() public {
        setUpFixtures();
        payer = vm.addr(payerKey);
        usdc.mint(payer, 1_000e6);
    }

    function test_receiveWithAuthorization_transfersAndMarksNonceUsed() public {
        bytes32 nonce = keccak256("nonce-1");
        (uint8 v, bytes32 r, bytes32 s) =
            signReceiveAuthorization(payerKey, payer, recipient, 100e6, 0, block.timestamp + 1 hours, nonce);

        vm.prank(recipient);
        usdc.receiveWithAuthorization(payer, recipient, 100e6, 0, block.timestamp + 1 hours, nonce, v, r, s);

        assertEq(usdc.balanceOf(recipient), 100e6);
        assertTrue(usdc.authorizationState(payer, nonce));
    }

    function test_receiveWithAuthorization_revertsOnReplay() public {
        bytes32 nonce = keccak256("nonce-2");
        (uint8 v, bytes32 r, bytes32 s) =
            signReceiveAuthorization(payerKey, payer, recipient, 50e6, 0, block.timestamp + 1 hours, nonce);

        vm.prank(recipient);
        usdc.receiveWithAuthorization(payer, recipient, 50e6, 0, block.timestamp + 1 hours, nonce, v, r, s);

        vm.prank(recipient);
        vm.expectRevert();
        usdc.receiveWithAuthorization(payer, recipient, 50e6, 0, block.timestamp + 1 hours, nonce, v, r, s);
    }

    function test_receiveWithAuthorization_revertsWhenNotYetValid() public {
        bytes32 nonce = keccak256("nonce-3");
        uint256 validAfter = block.timestamp + 1 days;
        (uint8 v, bytes32 r, bytes32 s) =
            signReceiveAuthorization(payerKey, payer, recipient, 10e6, validAfter, block.timestamp + 2 days, nonce);

        vm.prank(recipient);
        vm.expectRevert();
        usdc.receiveWithAuthorization(payer, recipient, 10e6, validAfter, block.timestamp + 2 days, nonce, v, r, s);
    }

    function test_receiveWithAuthorization_revertsWhenExpired() public {
        bytes32 nonce = keccak256("nonce-4");
        uint256 validBefore = block.timestamp + 1 hours;
        (uint8 v, bytes32 r, bytes32 s) =
            signReceiveAuthorization(payerKey, payer, recipient, 10e6, 0, validBefore, nonce);

        vm.warp(validBefore + 1);

        vm.prank(recipient);
        vm.expectRevert();
        usdc.receiveWithAuthorization(payer, recipient, 10e6, 0, validBefore, nonce, v, r, s);
    }

    function test_receiveWithAuthorization_revertsOnWrongSigner() public {
        uint256 wrongKey = 0xB0B;
        bytes32 nonce = keccak256("nonce-5");
        // Signed by wrongKey but claiming `from = payer` -> recovered signer != from.
        (uint8 v, bytes32 r, bytes32 s) =
            signReceiveAuthorization(wrongKey, payer, recipient, 10e6, 0, block.timestamp + 1 hours, nonce);

        vm.prank(recipient);
        vm.expectRevert();
        usdc.receiveWithAuthorization(payer, recipient, 10e6, 0, block.timestamp + 1 hours, nonce, v, r, s);
    }

    function test_receiveWithAuthorization_revertsWhenCallerIsNotRecipient() public {
        bytes32 nonce = keccak256("nonce-6");
        (uint8 v, bytes32 r, bytes32 s) =
            signReceiveAuthorization(payerKey, payer, recipient, 10e6, 0, block.timestamp + 1 hours, nonce);

        address stranger = makeAddr("stranger");
        vm.prank(stranger);
        vm.expectRevert();
        usdc.receiveWithAuthorization(payer, recipient, 10e6, 0, block.timestamp + 1 hours, nonce, v, r, s);
    }

    function test_cancelAuthorization_thenUseReverts() public {
        bytes32 nonce = keccak256("nonce-7");
        bytes32 structHash = keccak256(abi.encode(usdc.CANCEL_AUTHORIZATION_TYPEHASH(), payer, nonce));
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", usdcDomainSeparator(), structHash));
        (uint8 cv, bytes32 cr, bytes32 cs) = vm.sign(payerKey, digest);

        usdc.cancelAuthorization(payer, nonce, cv, cr, cs);
        assertTrue(usdc.authorizationState(payer, nonce));

        (uint8 v, bytes32 r, bytes32 s) =
            signReceiveAuthorization(payerKey, payer, recipient, 10e6, 0, block.timestamp + 1 hours, nonce);
        vm.prank(recipient);
        vm.expectRevert();
        usdc.receiveWithAuthorization(payer, recipient, 10e6, 0, block.timestamp + 1 hours, nonce, v, r, s);
    }
}
