// จัดกลุ่มบริการ (ชื่อบริการ) เป็น "ในประเทศ" หรือ "ระหว่างประเทศ"
//
// ลำดับการตัดสิน:
//   1. ถ้าในชีตมีคอลัมน์ "กลุ่มบริการ" และกรอกค่าไว้ ใช้ค่านั้นก่อน (ดู dataService.js)
//   2. ชื่อที่ระบุไว้ตรงตัวใน SERVICE_GROUP_OVERRIDES
//   3. คำสำคัญใน INTERNATIONAL_PATTERNS -> ระหว่างประเทศ
//   4. นอกนั้นทั้งหมด -> ในประเทศ
//
// ถ้าพบบริการที่จัดกลุ่มผิด ให้เพิ่มชื่อบริการ (ตรงตามชีต) ลงใน SERVICE_GROUP_OVERRIDES

export const DOMESTIC = 'ในประเทศ';
export const INTERNATIONAL = 'ระหว่างประเทศ';
export const SERVICE_GROUPS = [DOMESTIC, INTERNATIONAL];

// ชื่อบริการที่ต้องการกำหนดกลุ่มเอง (มีผลเหนือกฎคำสำคัญ)
export const SERVICE_GROUP_OVERRIDES = {
  // EMS ระหว่างประเทศ (ชื่อในระบบไม่มีคำว่า World)
  'EMS(Document)': INTERNATIONAL,
  'EMS(Package)': INTERNATIONAL,
  'EMS (Document) ปณร.': INTERNATIONAL,
  // ค่าธรรมเนียมที่ใช้กับ Courier Post
  'Fuel Surcharge': INTERNATIONAL,
};

// คำสำคัญที่บ่งบอกว่าเป็นบริการระหว่างประเทศ
const INTERNATIONAL_PATTERNS = [
  /ePacket/i,
  /EMS World/i,
  /Courier Post/i,
  /Travel Lite World/i,
  /Inbound/i,
  /Dropoff Inter/i,
  /\bUSA\b/,
  /\bDDP\b/,
  /-AIR\b/,          // พัสดุฯ-AIR, บัตรภาพ-AIR, ไปรษณียบัตร-AIR (ไม่รวม "Air bubble")
  /Surface/i,        // พัสดุฯ-Surface
  /ทางอากาศ/,
  /ทางภาคพื้น/,      // พัสดุไปรษณีย์ทางภาคพื้น 2/3 (ส่งต่างประเทศทางเรือ/รถ)
  /ต่างฯ/,
  /ต่างประเทศ/,
  /ระหว่างประเทศ/,
];

const cache = new Map();

export const getServiceGroup = (serviceName) => {
  const name = (serviceName || '').toString().trim();
  if (!name) return DOMESTIC;
  if (cache.has(name)) return cache.get(name);

  let group = SERVICE_GROUP_OVERRIDES[name];
  if (!group) {
    group = INTERNATIONAL_PATTERNS.some((re) => re.test(name)) ? INTERNATIONAL : DOMESTIC;
  }
  cache.set(name, group);
  return group;
};

// รับค่าจากคอลัมน์ "กลุ่มบริการ" ในชีต (ถ้ามี) ให้เป็นค่ามาตรฐาน
export const normalizeServiceGroup = (value) => {
  const v = (value || '').toString().trim();
  if (!v) return null;
  if (v === DOMESTIC || /^domestic$/i.test(v)) return DOMESTIC;
  if (v === INTERNATIONAL || /^international$/i.test(v) || v === 'ต่างประเทศ') return INTERNATIONAL;
  return null;
};
