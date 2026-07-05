// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MemeFactory + Minimal Bonding Curve Token
 * @notice A minimal factory that deploys simple ERC20 tokens with a bonding curve that sets price per token.
 * - price = basePrice + (totalSupply * priceIncrement)
 * - tokens minted on purchase = msg.value / price
 * - fundsRaised tracked per token; when it reaches threshold (e.g., 10,000 OPN) the token is locked for trading
 */
contract MemeFactory is Ownable {
    struct TokenInfo {
        address tokenAddress;
        uint256 fundsRaised; // in wei
        uint256 basePrice; // price in wei for first token
        uint256 priceIncrement; // per-token price increment in wei
        uint256 threshold; // fundsRaised threshold to lock
        bool locked;
    }

    mapping(address => TokenInfo) public tokenInfo;
    address[] public tokens;

    event TokenLaunched(address indexed tokenAddress, string name, string symbol, uint256 basePrice, uint256 priceIncrement, uint256 threshold);
    event TokensPurchased(address indexed buyer, address indexed tokenAddress, uint256 amountPaid, uint256 tokensMinted, uint256 fundsRaised);
    event TokenLocked(address indexed tokenAddress);

    constructor() {}

    /**
     * @notice Deploy a new token tied to a simple bonding curve
     * @param name Token name
     * @param symbol Token symbol
     */
    function launchToken(string memory name, string memory symbol) external returns (address) {
        // configure sensible defaults
        uint256 basePrice = 1e15; // 0.001 OPN
        uint256 priceIncrement = 1e12; // incremental price per token
        uint256 threshold = 10000 * 1e18; // 10,000 OPN threshold

        MemeToken token = new MemeToken(name, symbol, address(this));
        address tokenAddr = address(token);

        TokenInfo storage info = tokenInfo[tokenAddr];
        info.tokenAddress = tokenAddr;
        info.fundsRaised = 0;
        info.basePrice = basePrice;
        info.priceIncrement = priceIncrement;
        info.threshold = threshold;
        info.locked = false;

        tokens.push(tokenAddr);

        emit TokenLaunched(tokenAddr, name, symbol, basePrice, priceIncrement, threshold);

        return tokenAddr;
    }

    /**
     * @notice Purchase tokens by sending native OPN to this function
     * @param tokenAddress The token contract created by this factory
     */
    function buyTokens(address tokenAddress) external payable {
        TokenInfo storage info = tokenInfo[tokenAddress];
        require(info.tokenAddress != address(0), "Unknown token");
        require(!info.locked, "Token funding is locked");
        require(msg.value > 0, "Send OPN to buy tokens");

        MemeToken token = MemeToken(tokenAddress);
        uint256 currentSupply = token.totalSupply();

        // price per token = basePrice + (currentSupply * priceIncrement)
        uint256 pricePerToken = info.basePrice + (currentSupply * info.priceIncrement);
        require(pricePerToken > 0, "Invalid price");

        uint256 tokensToMint = msg.value / pricePerToken;
        require(tokensToMint > 0, "Not enough OPN sent for 1 token at current price");

        // Mint tokens to buyer
        token.mint(msg.sender, tokensToMint * (10 ** token.decimals()));

        // update funds raised
        info.fundsRaised += msg.value;

        emit TokensPurchased(msg.sender, tokenAddress, msg.value, tokensToMint, info.fundsRaised);

        // If fundsRaised crosses threshold, lock further funding and trading
        if (info.fundsRaised >= info.threshold) {
            info.locked = true;
            emit TokenLocked(tokenAddress);
        }
    }

    /**
     * @notice Called by token contracts to check if trading is allowed
     */
    function isLocked(address tokenAddress) external view returns (bool) {
        return tokenInfo[tokenAddress].locked;
    }

    /** @notice Returns number of tokens launched */
    function getTokens() external view returns (address[] memory) {
        return tokens;
    }

    /**
     * @notice Owner can withdraw native funds accumulated in this contract (from fees or transfers). This factory design stores buyer funds inside the factory.
     */
    function withdraw(address payable to) external onlyOwner {
        uint256 bal = address(this).balance;
        require(bal > 0, "No funds");
        to.transfer(bal);
    }
}

contract MemeToken is ERC20 {
    address public factory;
    uint8 private _decimals;

    constructor(string memory name, string memory symbol, address factoryAddress) ERC20(name, symbol) {
        factory = factoryAddress;
        _decimals = 18;
    }

    modifier onlyFactory() {
        require(msg.sender == factory, "Only factory can call");
        _;
    }

    function mint(address to, uint256 amount) external onlyFactory {
        _mint(to, amount);
    }

    function decimals() public view virtual override returns (uint8) {
        return _decimals;
    }

    // Prevent transfers when factory locks trading
    function _beforeTokenTransfer(address from, address to, uint256 amount) internal virtual override {
        // allow minting and burning via factory
        if (from == address(0) || to == address(0)) {
            super._beforeTokenTransfer(from, to, amount);
            return;
        }

        MemeFactory f = MemeFactory(factory);
        require(!f.isLocked(address(this)), "Token trading locked");

        super._beforeTokenTransfer(from, to, amount);
    }
}
