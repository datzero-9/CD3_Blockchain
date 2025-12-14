const express = require('express');
const cors = require('cors');
const { ethers } = require('ethers');

// ================= CẤU HÌNH (SỬA LẠI NẾU CẦN) =================
// 1. Địa chỉ Contract (Lấy từ Remix sau khi deploy):
const CONTRACT_ADDRESS = "0x67B76c88e75507A75143dA824D1E856e6dC0CAbB"; 

// 2. Private Key của Admin (Account 0 trong Ganache):
const GATEKEEPER_PRIVATE_KEY = "0x886293989a16bdc6d85639be29cb1cb20e5f3ac4e2c1da4a48b5d839ea016080"; 

// 3. Đường dẫn Ganache:
const GANACHE_URL = "http://127.0.0.1:7545";
// =============================================================

// ABI Rút gọn (Chỉ giữ hàm cần thiết để code gọn)
const NFT_ABI = [
    "function mintContributionBadge(address to, string memory tokenURI) public returns (uint256)"
];

const app = express();
app.use(cors());
app.use(express.json());

// Kết nối trực tiếp với Ganache
const provider = new ethers.JsonRpcProvider(GANACHE_URL);
const gatekeeperWallet = new ethers.Wallet(GATEKEEPER_PRIVATE_KEY, provider);
const nftContract = new ethers.Contract(CONTRACT_ADDRESS, NFT_ABI, gatekeeperWallet);

app.post('/api/submit-contribution', async (req, res) => {
    const { walletAddress, ipfsCID } = req.body;

    if (!walletAddress || !ipfsCID) {
        return res.status(400).send({ error: "Thiếu địa chỉ ví hoặc ảnh." });
    }

    try {
        console.log(`\n--- 🚀 NHẬN YÊU CẦU TỪ: ${walletAddress} ---`);
        
        // 1. Giả lập AI Check
        if (ipfsCID.length < 5) return res.status(400).send({ error: "Ảnh lỗi." });
        console.log("✅ AI Đánh giá: ĐẠT.");

        // --- SỬA LỖI NONCE (QUAN TRỌNG) ---
        // Lấy số thứ tự giao dịch hiện tại của Admin để tránh bị trùng
        let currentNonce = await provider.getTransactionCount(gatekeeperWallet.address, "latest");
        console.log(`🔢 Nonce bắt đầu: ${currentNonce}`);

        // 2. MINT NFT
        console.log("🛠  Đang Mint NFT...");
        const metadataURI = `https://metadata.ipfs.io/${ipfsCID}`;
        
        const txMint = await nftContract.mintContributionBadge(walletAddress, metadataURI, { 
            gasLimit: 3000000,
            nonce: currentNonce // Dùng phiếu số 1
        });
        await txMint.wait();
        console.log(`🎉 Mint xong! Hash: ${txMint.hash}`);

        // 3. CHUYỂN TIỀN THƯỞNG (1 ETH)
        console.log("💸 Đang chuyển thưởng 1 ETH...");
        currentNonce++; // Tăng phiếu lên số 2

        const txPayment = await gatekeeperWallet.sendTransaction({
            to: walletAddress,
            value: ethers.parseEther("1.0"), 
            nonce: currentNonce,
            gasLimit: 21000 
        });
        await txPayment.wait();
        console.log(`💰 Chuyển tiền xong! Hash: ${txPayment.hash}`);

        // 4. TRẢ KẾT QUẢ
        res.status(200).send({
            message: "Thành công!",
            nftHash: txMint.hash,
            paymentHash: txPayment.hash
        });

    } catch (error) {
        console.error("❌ LỖI SERVER:", error);
        res.status(500).send({ error: "Lỗi xử lý: " + error.message });
    }
});

const PORT = 3001;
app.listen(PORT, () => {
    console.log(`Gatekeeper Server đang chạy tại http://localhost:${PORT}`);
});