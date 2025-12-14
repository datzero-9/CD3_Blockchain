// src/App.js
import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { uploadFileToIPFS } from './services/ipfs';
import './App.css';

const GATEKEEPER_API_URL = 'http://localhost:3001/api/submit-contribution';

function App() {
  const [currentAccount, setCurrentAccount] = useState(null);
  const [file, setFile] = useState(null);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('');

  // --- Chức năng kết nối Ví ---
  const connectWallet = async () => {
    if (!window.ethereum) {
      setStatus("Vui lòng cài đặt MetaMask!");
      return;
    }
    try {
      // Yêu cầu kết nối tài khoản
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      setCurrentAccount(accounts[0]);
    } catch (error) {
      console.error("Lỗi kết nối ví:", error);
      setStatus("Lỗi kết nối ví. Vui lòng kiểm tra MetaMask.");
    }
  };
  
  // Tự động kết nối/Lắng nghe sự kiện
  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', (accounts) => {
        setCurrentAccount(accounts.length > 0 ? accounts[0] : null);
      });
      connectWallet();
    }
  }, []);

  // --- Chức năng đóng góp dữ liệu ---
  const handleFileChange = (e) => setFile(e.target.files[0]);
  const handleDescriptionChange = (e) => setDescription(e.target.value);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentAccount || !file) {
      setStatus("Vui lòng kết nối ví và chọn ảnh/video.");
      return;
    }

    setStatus(`Đang tải lên IPFS (File: ${file.name})...`);
    try {
      // 1. UPLOAD DỮ LIỆU LÊN IPFS
      const ipfsCID = await uploadFileToIPFS(file); 
      
      setStatus("Đã tải lên IPFS. Đang gửi yêu cầu AI/Gatekeeper duyệt...");

      // 2. GỬI YÊU CẦU ĐẾN BACKEND GATEKEEPER
      const submissionData = {
        walletAddress: currentAccount,
        ipfsCID: ipfsCID,
        description: description,
      };

      const response = await fetch(GATEKEEPER_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submissionData),
      });

      const result = await response.json();

      if (response.ok) {
        setStatus(`🎉 Đóng góp được duyệt! NFT đang được mint (Tx: ${result.txHash}). Kiểm tra ví sau ít phút!`);
        setFile(null);
        setDescription('');
      } else {
        setStatus(`❌ AI từ chối: ${result.error || "Lỗi không xác định."}`);
      }

    } catch (error) {
      console.error("Lỗi trong quá trình đóng góp:", error);
      setStatus(`❌ Đã xảy ra lỗi kết nối Backend/IPFS: ${error.message}`);
    }
  };

  return (
    <div className="App">
      <h1>🌱 Cộng Đồng Đóng Góp Dữ Liệu Nông nghiệp NFT</h1>
      <div className="wallet-status">
        {currentAccount ? (
          <p>✅ Ví đã kết nối: <strong>{currentAccount.substring(0, 6)}...{currentAccount.slice(-4)}</strong></p>
        ) : (
          <button onClick={connectWallet}>Kết nối Wallet Web3 (MetaMask)</button>
        )}
      </div>
      
      <div className="contribution-form">
        <h2>Bước 1: Đóng Góp Dữ Liệu Thực tế</h2>
        <form onSubmit={handleSubmit}>
          <label>
            Ảnh/Video Bệnh thực tế:
            <input type="file" onChange={handleFileChange} required />
          </label>
          <label>
            Mô tả bệnh:
            <textarea 
              value={description} 
              onChange={handleDescriptionChange} 
              placeholder="Chi tiết về loại cây, triệu chứng, và thời gian phát hiện."
              required 
            />
          </label>
          <button type="submit" disabled={!currentAccount || !file}>
            Gửi Đóng Góp & Nhận Badge NFT
          </button>
        </form>
        {status && <p className="status-message">Trạng thái: {status}</p>}
      </div>
    </div>
  );
}

export default App;