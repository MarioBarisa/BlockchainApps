// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {IProofNewsToken, IProofNewsModul} from "./IProofNews.sol";

contract ProofNewsRegistry is Ownable, EIP712 {
    bytes32 private constant REGISTRATION_TYPEHASH = keccak256(
        "Registration(bytes32 generationId,bytes32 contentHash,address creator,uint256 signerVersion)"
    );

    struct Proof {
        bytes32 contentHash;
        address creator;
        uint256 registeredAt;
        address attestor;
        uint256 signerVersion;
    }

    address public immutable token;
    address public serverSigner;
    uint256 private currentSignerVersion;
    mapping(bytes32 => Proof) private proofs;

    constructor(address tokenAddress, address initialSigner)
        Ownable(msg.sender)
        EIP712("ProofNewsRegistry", "1")
    {
        require(tokenAddress.code.length > 0, "Neispravan token");
        require(initialSigner != address(0), "Neispravan potpisnik");
        token = tokenAddress;
        serverSigner = initialSigner;
        currentSignerVersion = 1;
    }

    function registerProof(
        bytes32 generationId,
        bytes32 contentHash,
        address creator,
        uint256 version,
        bytes calldata signature
    ) external {
        require(generationId != bytes32(0), "Neispravan ID generacije");
        require(contentHash != bytes32(0), "Neispravan hash");
        require(creator != address(0), "Neispravan registrator");
        require(msg.sender == creator, "Potvrda ne pripada ovom novcaniku");
        require(proofs[generationId].creator == address(0), "Generacija je vec registrirana");
        require(IProofNewsToken(token).registry() == address(this), "Token nije povezan s registrom");
        require(version == currentSignerVersion, "Potvrda vise ne vrijedi");

        bytes32 structHash = keccak256(
            abi.encode(REGISTRATION_TYPEHASH, generationId, contentHash, creator, version)
        );
        (address attestor, ECDSA.RecoverError error,) = ECDSA.tryRecover(_hashTypedDataV4(structHash), signature);
        require(error == ECDSA.RecoverError.NoError && attestor == serverSigner, "Nevaljana potvrda ProofNewsa");

        uint256 registeredAt = block.timestamp;
        // Ako mint padne, poništava se i upis dokaza.
        proofs[generationId] = Proof(contentHash, creator, registeredAt, attestor, version);
        IProofNewsToken(token).mintProof(creator);
        emit IProofNewsModul.ProofRegistered(generationId, contentHash, creator, registeredAt, attestor, version);
    }

    function getProof(bytes32 generationId)
        external
        view
        returns (
            bytes32 contentHash,
            address creator,
            uint256 registeredAt,
            address attestor,
            uint256 signerVersion
        )
    {
        Proof storage proof = proofs[generationId];
        return (proof.contentHash, proof.creator, proof.registeredAt, proof.attestor, proof.signerVersion);
    }

    function verifyProof(bytes32 generationId, bytes32 candidateHash)
        external
        view
        returns (bool exists, bool matches)
    {
        Proof storage proof = proofs[generationId];
        exists = proof.creator != address(0);
        matches = exists && proof.contentHash == candidateHash;
    }

    function signerVersion() external view returns (uint256) {
        return currentSignerVersion;
    }

    function setServerSigner(address newSigner) external onlyOwner {
        require(newSigner != address(0), "Neispravan potpisnik");
        address previousSigner = serverSigner;
        require(newSigner != previousSigner, "Potpisnik je vec postavljen");
        require(currentSignerVersion < type(uint256).max, "Dosegnuta maksimalna verzija");

        serverSigner = newSigner;
        currentSignerVersion += 1;
        emit IProofNewsModul.ServerSignerUpdated(previousSigner, newSigner, currentSignerVersion);
    }

    function transferOwnership(address newOwner) public override onlyOwner {
        require(newOwner != address(0), "Neispravan vlasnik");
        _transferOwnership(newOwner);
    }

    function renounceOwnership() public pure override {
        revert("Odricanje vlasnistva nije dopusteno");
    }

    function _checkOwner() internal view override {
        require(owner() == _msgSender(), "Nisi vlasnik");
    }
}
