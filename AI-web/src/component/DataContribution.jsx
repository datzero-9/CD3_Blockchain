import React, { useState } from 'react';
// Import hàm xử lý upload IPFS của bạn
import { uploadFileToIPFS } from './pinataService'; 

const DataContribution = ({ currentWalletAddress }) => {
  const [file, setFile] = useState(null);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('');

  const handleFileChange = (event) => {
    setFile(event.target.files[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentWalletAddress || !file) {
      setStatus("Vui lòng kết nối ví và chọn ảnh/video.");
      return;
    }

    setStatus("Đang tải dữ liệu lên IPFS...");
    try {
      // 1. UPLOAD DỮ LIỆU LÊN IPFS
      // LƯU Ý: Hàm này nên gọi một API Backend để upload an toàn
      const ipfsCID = await uploadFileToIPFS(file); 
      console.log("CID IPFS:", ipfsCID);
      
      setStatus("Đã tải lên IPFS. Đang gửi yêu cầu đến AI/Gatekeeper...");

      // 2. GỬI YÊU CẦU ĐẾN BACKEND (GATEKEEPER)
      const submissionData = {
        walletAddress: currentWalletAddress,
        ipfsCID: ipfsCID,
        description: description,
        // Dữ liệu bổ sung (ví dụ: loại cây, vị trí GPS nếu có)
      };

      const response = await fetch('YOUR_BACKEND_API_GATEKEEPER_URL/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submissionData),
      });

      const result = await response.json();

      if (response.ok) {
        setStatus(`🎉 Đóng góp đã được tiếp nhận! Trạng thái: ${result.message}. Vui lòng đợi NFT được mint.`);
        // Reset form
        setFile(null);
        setDescription('');
      } else {
        setStatus(`❌ Lỗi gửi yêu cầu: ${result.error}`);
      }

    } catch (error) {
      console.error("Lỗi trong quá trình đóng góp:", error);
      setStatus(`❌ Đã xảy ra lỗi: ${error.message}`);
    }
  };

  return (
    <div style={{ marginTop: '20px', border: '1px solid #ccc', padding: '20px' }}>
      <h2>🌱 Đóng Góp Dữ Liệu Nhận NFT</h2>
      <form onSubmit={handleSubmit}>
        <label>
          Ảnh/Video Bệnh thực tế:
          <input type="file" onChange={handleFileChange} required />
        </label>
        <br/><br/>
        <label>
          Mô tả ngắn (Triệu chứng):
          <textarea 
            value={description} 
            onChange={(e) => setDescription(e.target.value)} 
            placeholder="Ví dụ: Lá vàng, đốm đen, xuất hiện 3 ngày trước."
            required 
          />
        </label>
        <br/><br/>
        <button type="submit" disabled={!currentWalletAddress || !file}>
          {currentWalletAddress ? 'Gửi Đóng Góp' : 'Kết nối ví trước'}
        </button>
      </form>
      {status && <p style={{ marginTop: '15px', fontWeight: 'bold' }}>Trạng thái: {status}</p>}
    </div>
  );
};
// Giả định hàm này nằm trong một file riêng và gọi API Backend của bạn
const uploadFileToIPFS = async (file) => {
    // TẠO ĐOẠN CODE NÀY ĐỂ GỌI BACKEND UPLOAD LÊN IPFS
    // VÍ DỤ: return (await fetch('/api/upload-ipfs', { method: 'POST', body: file })).json().cid
    return `QmSimulatedCID${Math.random().toString(36).substring(7)}`; // Mô phỏng CID
}

export default DataContribution;