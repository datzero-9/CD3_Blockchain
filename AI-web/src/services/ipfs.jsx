import axios from 'axios';

// 🔐 THAY THẾ BẰNG KEY CỦA BẠN LẤY TỪ PINATA.CLOUD 🔐
const PINATA_API_KEY = "7d16d4da3ba958073ce3"; 
const PINATA_SECRET_KEY = "213bc6a254111d629ab479fcb067397f9fea9210c174d4dfa9d7ec08e8821560";

export const uploadFileToIPFS = async (file) => {
  const url = `https://api.pinata.cloud/pinning/pinFileToIPFS`;

  // Tạo form data để chứa file ảnh
  let data = new FormData();
  data.append('file', file);

  // Thêm metadata (tùy chọn - để dễ quản lý trên Pinata)
  const metadata = JSON.stringify({
    name: file.name,
    keyvalues: {
      project: 'Durian-AI-Contribution'
    }
  });
  data.append('pinataMetadata', metadata);

  // Cấu hình options cho Pinata (để tránh trùng file)
  const pinataOptions = JSON.stringify({
    cidVersion: 0,
  });
  data.append('pinataOptions', pinataOptions);

  try {
    const res = await axios.post(url, data, {
      maxBodyLength: "Infinity",
      headers: {
        'Content-Type': `multipart/form-data; boundary=${data._boundary}`,
        // Gắn chìa khóa vào header để xác thực
        pinata_api_key: PINATA_API_KEY,
        pinata_secret_api_key: PINATA_SECRET_KEY
      }
    });

    console.log("Upload IPFS thành công:", res.data);
    // Trả về mã CID (ví dụ: QmXyz...)
    return res.data.IpfsHash; 
    
  } catch (error) {
    console.error("Lỗi khi upload lên IPFS: ", error);
    alert("Lỗi upload ảnh lên IPFS! Kiểm tra console.");
    throw error;
  }
};