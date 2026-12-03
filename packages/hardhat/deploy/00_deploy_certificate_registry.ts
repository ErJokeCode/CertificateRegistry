import { deployScript, artifacts } from "../rocketh/deploy.js";

export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;
    const registry = await env.deploy("CertificateRegistry", {
      account: deployer,
      artifact: artifacts.CertificateRegistry,
      args: [],
    });
    console.log("CertificateRegistry issuer:", await env.read(registry, { functionName: "issuer" }));
  },
  { tags: ["CertificateRegistry"] },
);
