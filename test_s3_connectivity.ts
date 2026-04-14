import { S3Service } from './src/services/s3.service';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Load environment variables from .env
dotenv.config();

async function testS3() {
  const filePath = path.join(process.cwd(), 'agentdocs.md');
  
  if (!fs.existsSync(filePath)) {
    console.error(`❌ Error: ${filePath} not found.`);
    return;
  }

  const buffer = fs.readFileSync(filePath);
  const fileName = `test/aizen-verification-${Date.now()}.md`;

  console.log("--------------------------------------------------");
  console.log("🚀 AIZEN-OS STORAGE VERIFICATION RUN");
  console.log("--------------------------------------------------");

  try {
    console.log(`[1/3] Uploading ${filePath} to S3...`);
    // Using text/markdown for this specific test
    const s3Url = await S3Service.uploadBuffer(buffer, fileName, "text/markdown");
    console.log(`✅ Upload Successful: ${s3Url}`);

    console.log("[2/3] Generating Managed Signed URL (expires in 24h)...");
    const signedUrl = await S3Service.getSignedDownloadUrl(fileName);
    console.log(`✅ Signed URL Created.`);
    console.log(`🔗 Link: ${signedUrl}`);

    console.log("[3/3] Final Status: PASS");
    console.log("--------------------------------------------------");
    console.log("Your Storage Layer is now FULLY OPERATIONAL.");
  } catch (error: any) {
    console.error("--------------------------------------------------");
    console.error("❌ VERIFICATION FAILED");
    console.error(`Reason: ${error.message}`);
    
    if (error.message.includes('credentials')) {
       console.error("💡 Hint: Check your AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in .env");
    } else if (error.message.includes('Bucket')) {
       console.error(`💡 Hint: The bucket name '${process.env.AWS_S3_BUCKET}' might be incorrect or doesn't exist.`);
    }
  }
}

testS3();
