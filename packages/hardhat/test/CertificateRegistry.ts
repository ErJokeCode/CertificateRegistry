import { expect } from "chai";
import { network } from "hardhat";
import type { Abi_CertificateRegistry } from "../generated/abis/CertificateRegistry.js";
import { loadAndExecuteDeploymentsFromFiles } from "../rocketh/environment.js";

const { provider, networkHelpers, ethers } = await network.create();
const HASH = ethers.sha256(ethers.toUtf8Bytes("sample certificate PDF"));
const OTHER_HASH = ethers.sha256(ethers.toUtf8Bytes("modified certificate PDF"));

async function deployFixture() {
  const env = await loadAndExecuteDeploymentsFromFiles({ provider });
  const { address, abi } = env.get<Abi_CertificateRegistry>("CertificateRegistry");
  const registry = await ethers.getContractAt(abi, address);
  const [issuer, recipient, outsider] = await ethers.getSigners();
  const outsiderRegistry = await ethers.getContractAt(abi, address, outsider);
  return { registry, outsiderRegistry, issuer, recipient };
}

describe("CertificateRegistry", function () {
  it("issues a certificate and verifies only its exact file hash", async function () {
    const { registry, issuer, recipient } = await networkHelpers.loadFixture(deployFixture);
    expect(await registry.issuer()).to.equal(issuer.address);

    await registry.issueCertificate(101, recipient.address, HASH);
    const certificate = await registry.getCertificate(101);
    expect(certificate.fileHash).to.equal(HASH);
    expect(certificate.recipient).to.equal(recipient.address);
    expect(certificate.issuedAt).to.be.greaterThan(0n);
    expect(certificate.revoked).to.equal(false);
    expect(await registry.verifyCertificate(101, HASH)).to.equal(true);
    expect(await registry.verifyCertificate(101, OTHER_HASH)).to.equal(false);
    expect(await registry.verifyCertificate(999, HASH)).to.equal(false);
  });

  it("emits the status event on issue and revocation", async function () {
    const { registry, recipient } = await networkHelpers.loadFixture(deployFixture);
    await expect(registry.issueCertificate(101, recipient.address, HASH))
      .to.emit(registry, "CertificateStatusChanged")
      .withArgs(101, recipient.address, false);
    await expect(registry.revokeCertificate(101))
      .to.emit(registry, "CertificateStatusChanged")
      .withArgs(101, recipient.address, true);
    expect(await registry.verifyCertificate(101, HASH)).to.equal(false);
  });

  it("rejects unauthorized writes and invalid or duplicate records", async function () {
    const { registry, outsiderRegistry, recipient } = await networkHelpers.loadFixture(deployFixture);
    await expect(outsiderRegistry.issueCertificate(1, recipient.address, HASH)).to.be.revertedWith("Only issuer");
    await expect(registry.issueCertificate(0, recipient.address, HASH)).to.be.revertedWith("Invalid ID");
    await expect(registry.issueCertificate(1, ethers.ZeroAddress, HASH)).to.be.revertedWith("Invalid recipient");
    await expect(registry.issueCertificate(1, recipient.address, ethers.ZeroHash)).to.be.revertedWith("Invalid hash");
    await expect(registry.revokeCertificate(1)).to.be.revertedWith("Certificate not found");
    await registry.issueCertificate(1, recipient.address, HASH);
    await expect(registry.issueCertificate(1, recipient.address, OTHER_HASH)).to.be.revertedWith("Certificate exists");
    await expect(outsiderRegistry.revokeCertificate(1)).to.be.revertedWith("Only issuer");
    await registry.revokeCertificate(1);
    await expect(registry.revokeCertificate(1)).to.be.revertedWith("Already revoked");
    await expect(registry.issueCertificate(1, recipient.address, HASH)).to.be.revertedWith("Certificate exists");
  });
});
