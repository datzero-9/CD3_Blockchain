import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { uploadFileToIPFS } from './services/ipfs'; 
import './App.css';

const GATEKEEPER_API_URL = 'http://localhost:3001/api/submit-contribution';
const GANACHE_URL = "http://127.0.0.1:7545"; 

export default function App() {
  const [currentAccount, setCurrentAccount] = useState(null);
  const [balance, setBalance] = useState("0");
  const [file, setFile] = useState(null);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('');
  const [successInfo, setSuccessInfo] = useState(null);
  
  // State lưu lịch sử giao dịch
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // --- 1. HÀM CẬP NHẬT SỐ DƯ ---
  const updateBalance = async (account) => {
    if (!account) return;
    try {
      const directProvider = new ethers.JsonRpcProvider(GANACHE_URL);
      const bal = await directProvider.getBalance(account);
      setBalance(ethers.formatEther(bal));
    } catch (err) {
      console.error("Lỗi kết nối Ganache:", err);
    }
  };

  // --- 2. HÀM QUÉT LỊCH SỬ GIAO DỊCH (TÍNH NĂNG MỚI) ---
  const fetchHistory = async (account) => {
    if (!account) return;
    setLoadingHistory(true);
    const provider = new ethers.JsonRpcProvider(GANACHE_URL);
    
    try {
        const historyData = [];
        // Lấy block mới nhất
        const latestBlock = await provider.getBlockNumber();
        
        // Quét ngược từ block mới nhất về quá khứ (Giới hạn 50 block gần nhất cho nhanh)
        // Nếu muốn quét hết thì để i >= 0
        const startBlock = Math.max(0, latestBlock - 50); 

        for (let i = latestBlock; i >= startBlock; i--) {
            // Lấy thông tin block và các giao dịch bên trong (prefetchedTransactions)
            const block = await provider.getBlock(i, true);
            
            if (block && block.prefetchedTransactions) {
                for (const tx of block.prefetchedTransactions) {
                    // Kiểm tra xem ví mình là người Gửi (From) hay người Nhận (To)
                    if (tx.from.toLowerCase() === account.toLowerCase() || (tx.to && tx.to.toLowerCase() === account.toLowerCase())) {
                        
                        const isReceive = tx.to && tx.to.toLowerCase() === account.toLowerCase();
                        
                        historyData.push({
                            hash: tx.hash,
                            type: isReceive ? "Nhận tiền (+)" : "Chuyển đi (-)",
                            value: ethers.formatEther(tx.value),
                            block: i,
                            from: tx.from,
                            to: tx.to
                        });
                    }
                }
            }
        }
        setHistory(historyData);
    } catch (error) {
        console.error("Lỗi quét lịch sử:", error);
    }
    setLoadingHistory(false);
  };

  const connectWallet = async () => {
    if (!window.ethereum) return setStatus("Vui lòng cài MetaMask!");
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      const account = accounts[0];
      
      setCurrentAccount(account);
      updateBalance(account);
      fetchHistory(account); // Gọi hàm lấy lịch sử khi kết nối
    } catch (err) {
      setStatus("Không thể kết nối ví!");
    }
  };

  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.on("accountsChanged", (accs) => {
        if (accs.length) {
          setCurrentAccount(accs[0]);
          updateBalance(accs[0]);
          fetchHistory(accs[0]);
        } else {
          setCurrentAccount(null);
          setBalance("0");
          setHistory([]);
        }
      });
      connectWallet();
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file || !currentAccount) return setStatus("Hãy kết nối ví và chọn tệp!");

    setStatus(`⏳ Đang tải ảnh lên IPFS...`);
    setSuccessInfo(null);

    try {
      const ipfsCID = await uploadFileToIPFS(file);
      setStatus("🤖 Đã tải xong. Đang gửi lên Server...");

      const res = await fetch(GATEKEEPER_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: currentAccount,
          ipfsCID,
          description,
        }),
      });

      const result = await res.json();

      if (res.ok) {
        setStatus("✅ Thành công! Đang cập nhật dữ liệu...");

        // Cập nhật số dư & Lịch sử mới
        await updateBalance(currentAccount);
        await fetchHistory(currentAccount); 

        const provider = new ethers.JsonRpcProvider(GANACHE_URL);
        const receiptMint = await provider.getTransactionReceipt(result.nftHash);
        const receiptPay = await provider.getTransactionReceipt(result.paymentHash);

        let totalGas = "0";
        if (receiptMint && receiptPay) {
            const gas1 = receiptMint.gasUsed * receiptMint.gasPrice;
            const gas2 = receiptPay.gasUsed * receiptPay.gasPrice;
            totalGas = ethers.formatEther(gas1 + gas2);
        }

        setSuccessInfo({
            reward: "1.0",
            gasCost: totalGas,
            nftHash: result.nftHash
        });

        setStatus("🎉 GIAO DỊCH HOÀN TẤT!");
        setFile(null);
        setDescription("");
      } else {
        setStatus(`❌ Lỗi Server: ${result.error}`);
      }
    } catch (err) {
      console.error(err);
      setStatus("❌ Lỗi hệ thống!");
    }
  };

  return (
    <div className="min-h-screen bg-green-50 flex flex-col items-center py-10 font-sans">
      <h1 className="text-3xl font-bold text-green-800 mb-6">🌱 Nông Nghiệp 4.0: Đóng Góp & Nhận Thưởng</h1>

      <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-6 border border-green-200">
        
        {/* --- KHUNG VÍ --- */}
        <div className="mb-6 p-4 bg-green-100 rounded-lg text-center relative">
          {currentAccount ? (
            <>
              <p className="text-xs text-green-700 font-bold mb-1">VÍ CỦA BẠN</p>
              <p className="text-xs font-mono text-gray-600 truncate px-4 font-semibold">{currentAccount}</p>
              <div className="mt-2 flex flex-col items-center">
                <span className="text-gray-500 text-xs">Số dư hiện tại:</span>
                <div className="flex items-center gap-2">
                    <span className="text-3xl font-bold text-green-700">
                      {parseFloat(balance).toFixed(4)} ETH
                    </span>
                    <button onClick={() => { updateBalance(currentAccount); fetchHistory(currentAccount); }} className="p-1 bg-white rounded-full shadow hover:bg-gray-200" title="Làm mới">🔄</button>
                </div>
              </div>
            </>
          ) : (
            <button onClick={connectWallet} className="bg-green-600 text-white px-6 py-2 rounded-full font-bold shadow hover:bg-green-700">🦊 Kết nối MetaMask</button>
          )}
        </div>

        {/* --- FORM --- */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Ảnh hiện trường</label>
            <input type="file" onChange={(e) => setFile(e.target.files[0])} className="w-full text-sm border p-2 rounded bg-gray-50" required />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Mô tả</label>
            <textarea className="w-full border p-2 rounded h-20" placeholder="Mô tả bệnh..." value={description} onChange={(e) => setDescription(e.target.value)} required />
          </div>
          <button type="submit" disabled={!currentAccount || !file} className="w-full bg-green-600 text-white py-3 rounded-lg font-bold shadow hover:bg-green-700 disabled:opacity-50">
            🚀 Gửi Dữ Liệu & Nhận 1 ETH
          </button>
        </form>

        {/* --- TRẠNG THÁI --- */}
        {status && <div className="mt-4 text-center text-sm italic text-gray-600">{status}</div>}

        {/* --- HÓA ĐƠN --- */}
        {successInfo && (
          <div className="mt-6 border-t-2 border-dashed border-gray-300 pt-4 animate-bounce-in">
            <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-300 relative">
              <div className="absolute top-0 right-0 bg-yellow-200 text-yellow-800 text-[10px] px-2 py-1 font-bold rounded-bl-lg">ĐÃ THANH TOÁN</div>
              <h3 className="text-center font-bold text-yellow-800 mb-2">💰 HÓA ĐƠN NHẬN THƯỞNG</h3>
              <div className="flex justify-between text-sm mb-1">
                <span>Tiền thưởng:</span><span className="font-bold text-green-600">+{successInfo.reward} ETH</span>
              </div>
              <div className="flex justify-between text-sm mb-1">
                <span>Phí Gas (Admin trả):</span><span className="font-bold text-gray-500">{parseFloat(successInfo.gasCost).toFixed(5)} ETH</span>
              </div>
              <div className="text-center mt-2 text-xs text-blue-500 truncate">Tx: {successInfo.nftHash}</div>
            </div>
          </div>
        )}

      </div>

      {/* --- LỊCH SỬ GIAO DỊCH (PHẦN MỚI) --- */}
      <div className="w-full max-w-md mt-8">
        <h3 className="text-lg font-bold text-gray-700 mb-3 px-2 border-l-4 border-green-600">
            📜 Lịch sử giao dịch gần đây
        </h3>
        
        {loadingHistory ? (
            <p className="text-center text-gray-500 text-sm">Đang quét Blockchain...</p>
        ) : history.length === 0 ? (
            <p className="text-center text-gray-400 text-sm bg-white p-4 rounded-lg shadow">Chưa có giao dịch nào.</p>
        ) : (
            <div className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-100">
                {history.map((tx, index) => (
                    <div key={index} className="flex justify-between items-center p-3 border-b border-gray-100 hover:bg-gray-50 transition">
                        <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold ${tx.type.includes("Nhận") ? "bg-green-500" : "bg-red-500"}`}>
                                {tx.type.includes("Nhận") ? "↓" : "↑"}
                            </div>
                            <div>
                                <p className="text-sm font-bold text-gray-700">{tx.type}</p>
                                <p className="text-[10px] text-gray-400 font-mono">{tx.hash.substring(0, 12)}...</p>
                            </div>
                        </div>
                        <div className="text-right">
                            <p className={`text-sm font-bold ${tx.type.includes("Nhận") ? "text-green-600" : "text-gray-800"}`}>
                                {tx.value} ETH
                            </p>
                            <p className="text-[10px] text-gray-400">Block #{tx.block}</p>
                        </div>
                    </div>
                ))}
            </div>
        )}
      </div>

    </div>
  );
}