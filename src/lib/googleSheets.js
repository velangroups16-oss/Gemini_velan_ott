// src/lib/googleSheets.js
const crypto = require("crypto");
const { queryTable } = require("./db");
function getRequiredEncryptionKey() {
  const secret = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;
  if (!secret || secret.trim().length < 16) throw new Error("GOOGLE_TOKEN_ENCRYPTION_KEY must be configured (minimum 16 characters)");
  return crypto.createHash("sha256").update(secret.trim()).digest();
}
function encryptToken(plain) {
  if (!plain) return "";
  const key=getRequiredEncryptionKey(), iv=crypto.randomBytes(12), cipher=crypto.createCipheriv("aes-256-gcm",key,iv);
  const enc=Buffer.concat([cipher.update(plain,"utf8"),cipher.final()]), tag=cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}
function decryptToken(payload) {
  if (!payload || !payload.includes(":")) return "";
  const key=getRequiredEncryptionKey(), [ivHex,tagHex,encHex]=payload.split(":");
  if (!ivHex || !tagHex || !encHex) throw new Error("Malformed encrypted token");
  const decipher=crypto.createDecipheriv("aes-256-gcm",key,Buffer.from(ivHex,"hex"));
  decipher.setAuthTag(Buffer.from(tagHex,"hex"));
  return Buffer.concat([decipher.update(Buffer.from(encHex,"hex")),decipher.final()]).toString("utf8");
}
function columnIndexToLetter(colIndex) {
  let num=Math.max(1,Number(colIndex)||1), letters="";
  while(num>0){const rem=(num-1)%26;letters=String.fromCharCode(65+rem)+letters;num=Math.floor((num-1)/26);}
  return letters;
}
function neutralizeSheetCell(val) {
  let str=typeof val==="object"&&val!==null?JSON.stringify(val):String(val??"");
  str=str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"");
  return /^[=+\-@\t\r]/.test(str)?`'${str}`:str;
}
function createOAuthStateToken() {
  const nonce=crypto.randomBytes(16).toString("hex"),ts=Date.now().toString(),key=getRequiredEncryptionKey();
  const sig=crypto.createHmac("sha256",key).update(`${nonce}.${ts}`).digest("hex");
  return `${nonce}.${ts}.${sig}`;
}
function verifyOAuthStateToken(stateToken,maxAgeMs=600000) {
  if(!stateToken||typeof stateToken!=="string")return false;
  const parts=stateToken.split(".");if(parts.length!==3)return false;
  const [nonce,tsStr,sig]=parts,ts=Number(tsStr);
  if(!nonce||!Number.isFinite(ts)||Date.now()-ts>maxAgeMs)return false;
  const expected=crypto.createHmac("sha256",getRequiredEncryptionKey()).update(`${nonce}.${tsStr}`).digest("hex");
  const a=Buffer.from(sig,"utf8"),b=Buffer.from(expected,"utf8");
  return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
function buildGoogleAuthUrl(redirectUri,stateToken) {
  const clientId=process.env.GOOGLE_CLIENT_ID;if(!clientId)throw new Error("GOOGLE_CLIENT_ID is not configured");
  const scopes=["https://www.googleapis.com/auth/drive.file","https://www.googleapis.com/auth/spreadsheets","https://www.googleapis.com/auth/userinfo.email"].join(" ");
  const params=new URLSearchParams({client_id:clientId,redirect_uri:redirectUri,response_type:"code",access_type:"offline",prompt:"consent",scope:scopes,state:stateToken});
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}
async function exchangeAuthCode(code,redirectUri) {
  const clientId=process.env.GOOGLE_CLIENT_ID,clientSecret=process.env.GOOGLE_CLIENT_SECRET;
  if(!clientId||!clientSecret)throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required");
  const res=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code,client_id:clientId,client_secret:clientSecret,redirect_uri:redirectUri,grant_type:"authorization_code"})});
  const data=await res.json();if(!res.ok)throw new Error(data.error_description||data.error||"OAuth code exchange failed");return data;
}
async function getValidAccessToken(integrationRow) {
  const clientId=process.env.GOOGLE_CLIENT_ID,clientSecret=process.env.GOOGLE_CLIENT_SECRET,refreshToken=decryptToken(integrationRow.encrypted_refresh_token);
  if(!refreshToken)throw new Error("Google account not connected or refresh token unavailable");
  if(!clientId||!clientSecret)throw new Error("Google OAuth client credentials missing");
  const res=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken,grant_type:"refresh_token"})});
  const data=await res.json();if(!res.ok||!data.access_token)throw new Error(data.error_description||"Token refresh failed");return data.access_token;
}
async function syncSubmissionToGoogleSheet({submission,answers,form}) {
  if(submission.google_sync_status==="Synced"&&submission.google_sheet_row_ref)return {status:"Synced",rowRef:submission.google_sheet_row_ref,error:"",alreadySynced:true};
  const rows=await queryTable("ott_google_integrations",{params:"integration_key=eq.primary&limit=1"}),integ=rows&&rows[0];
  const sheetId=(form&&form.google_sheet_id)||(integ&&integ.spreadsheet_id),tabName=(form&&form.google_tab_name)||"Submissions";
  if(!integ||!integ.is_connected||!sheetId)return {status:"Pending",rowRef:"",error:"Google account or Google Sheet not connected yet"};
  const accessToken=await getValidAccessToken(integ);
  const headers=["Submission ID","Code","Form Version","Status","Submitted At",...answers.map(a=>neutralizeSheetCell(a.field_label||a.field_key))];
  const valuesRow=[neutralizeSheetCell(submission.id),neutralizeSheetCell(submission.submission_code),neutralizeSheetCell(submission.form_version),neutralizeSheetCell(submission.application_status),neutralizeSheetCell(submission.submitted_at),...answers.map(a=>neutralizeSheetCell(a.answer_value))];
  const lastColLetter=columnIndexToLetter(Math.max(headers.length,valuesRow.length)),range1=encodeURIComponent(`${tabName}!A1:${lastColLetter}1`);
  const headRes=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${range1}`,{headers:{Authorization:`Bearer ${accessToken}`}});
  if(headRes.ok){const headData=await headRes.json(),existingRow=headData.values&&headData.values[0];if(!existingRow||existingRow.length<headers.length)await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${tabName}!A1`)}?valueInputOption=USER_ENTERED`,{method:"PUT",headers:{Authorization:`Bearer ${accessToken}`,"Content-Type":"application/json"},body:JSON.stringify({values:[headers]})});}
  const appendRange=encodeURIComponent(`${tabName}!A:${lastColLetter}`);
  const appRes=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${appendRange}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,{method:"POST",headers:{Authorization:`Bearer ${accessToken}`,"Content-Type":"application/json"},body:JSON.stringify({values:[valuesRow]})});
  const appJson=await appRes.json();if(!appRes.ok)throw new Error(appJson.error&&appJson.error.message?appJson.error.message:"Google Sheets append error");
  return {status:"Synced",rowRef:(appJson.updates&&appJson.updates.updatedRange)||"",error:""};
}
module.exports={encryptToken,decryptToken,columnIndexToLetter,neutralizeSheetCell,createOAuthStateToken,verifyOAuthStateToken,buildGoogleAuthUrl,exchangeAuthCode,getValidAccessToken,syncSubmissionToGoogleSheet};
