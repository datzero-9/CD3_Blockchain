import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';

const WalletConnect = () => {
  const [currentAccount, setCurrentAccount] = useState(null);
  const [provider, setProvider] = useState(null);

  const connectWallet = async () => {
    try {
      // Kiểm tra nếu MetaMask đã được cài đặt
      if (!window.ethereum) {
        alert("Vui lòng cài đặt MetaMask!");
        return;
      }

      // Khởi tạo Provider từ MetaMask
      const web3Provider = new ethers.BrowserProvider(window.ethereum);
      setProvider(web3Provider);
      
      // Yêu cầu kết nối tài khoản
      const accounts = await web3Provider.send("eth_requestAccounts", []);

      setCurrentAccount(accounts[0]);
      console.log("Wallet đã kết nối:", accounts[0]);

    } catch (error) {
      console.error("Lỗi kết nối ví:", error);
    }
  };
  
  // Kiểm tra trạng thái kết nối ví khi tải trang
  useEffect(() => {
    if (window.ethereum) {
      // Lắng nghe sự kiện thay đổi tài khoản
      window.ethereum.on('accountsChanged', (accounts) => {
        setCurrentAccount(accounts.length > 0 ? accounts[0] : null);
      });
      // Tự động kết nối nếu đã được cho phép
      connectWallet(); 
    }
  }, []);

  return (
    <div>
      {currentAccount ? (
        <p>✅ Đã kết nối: **{currentAccount.substring(0, 6)}...{currentAccount.slice(-4)}**</p>
      ) : (
        <button onClick={connectWallet}>Kết nối Wallet Web3</button>
      )}
    </div>
  );
};

export default WalletConnect;