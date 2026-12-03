// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title CertificateRegistry
/// @notice The deployer issues and revokes certificates. Files stay off-chain.
contract CertificateRegistry {
    struct Certificate {
        bytes32 fileHash;
        address recipient;
        uint64 issuedAt;
        bool revoked;
    }

    address public immutable issuer;
    mapping(uint256 => Certificate) private certificates;

    event CertificateStatusChanged(uint256 indexed id, address indexed recipient, bool revoked);

    modifier onlyIssuer() {
        require(msg.sender == issuer, "Only issuer");
        _;
    }

    constructor() {
        issuer = msg.sender;
    }

    function issueCertificate(uint256 id, address recipient, bytes32 fileHash) external onlyIssuer {
        require(id != 0, "Invalid ID");
        require(recipient != address(0), "Invalid recipient");
        require(fileHash != bytes32(0), "Invalid hash");
        require(certificates[id].issuedAt == 0, "Certificate exists");

        certificates[id] = Certificate({
            fileHash: fileHash,
            recipient: recipient,
            issuedAt: uint64(block.timestamp),
            revoked: false
        });
        emit CertificateStatusChanged(id, recipient, false);
    }

    function revokeCertificate(uint256 id) external onlyIssuer {
        Certificate storage certificate = certificates[id];
        require(certificate.issuedAt != 0, "Certificate not found");
        require(!certificate.revoked, "Already revoked");

        certificate.revoked = true;
        emit CertificateStatusChanged(id, certificate.recipient, true);
    }

    function getCertificate(uint256 id) external view returns (Certificate memory) {
        return certificates[id];
    }

    function verifyCertificate(uint256 id, bytes32 fileHash) external view returns (bool) {
        Certificate storage certificate = certificates[id];
        return certificate.issuedAt != 0 && !certificate.revoked && certificate.fileHash == fileHash;
    }
}
