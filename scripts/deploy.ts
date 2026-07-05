import { ethers } from "hardhat";

async function main() {
  const Factory = await ethers.getContractFactory("MemeFactory");
  const factory = await Factory.deploy();
  await factory.deployed();
  console.log("MemeFactory deployed to:", factory.address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
