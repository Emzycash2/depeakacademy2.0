import { promises as fs } from "fs";
import path from "path";

async function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
}

export async function readJson(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    return fallback;
  }
}

export async function writeJson(filePath, data) {
  await ensureDir(filePath);
  const json = JSON.stringify(data, null, 2);
  await fs.writeFile(filePath, json, "utf8");
}

export async function ensureDataFiles({ studentsFile, settingsFile, metaFile, resultsFile }) {
  await ensureDir(studentsFile);
  const defaults = [
    {
      file: studentsFile,
      value: [
        {
          studentId: "STU-2026-1001",
          admissionNo: "PAK1234",
          registrationDate: new Date().toISOString(),
          status: "Active",
          firstName: "John",
          middleName: "Emeka",
          lastName: "Doe",
          dateOfBirth: "2012-05-14",
          sex: "Male",
          stateOfOrigin: "Lagos",
          religion: "Christianity",
          class: "JSS 2",
          telNo: "0803-123-4567",
          emailAddress: "john.doe@example.com",
          contactAddress: "12 Unity Road, Mushin, Lagos",
          previousSchool: "Bright Stars Primary",
          nextOfKin: "Mary Doe",
          nextOfKinPhone: "0802-555-1111",
          healthCondition: "None",
          parentSignature: "Mary Doe",
          signatureDate: "2026-02-01"
        },
        {
          studentId: "STU-2026-1002",
          admissionNo: "PAK2345",
          registrationDate: new Date().toISOString(),
          status: "Active",
          firstName: "Mary",
          middleName: "Chidera",
          lastName: "James",
          dateOfBirth: "2013-09-02",
          sex: "Female",
          stateOfOrigin: "Ogun",
          religion: "Christianity",
          class: "JSS 1",
          telNo: "0812-333-9876",
          emailAddress: "mary.james@example.com",
          contactAddress: "5 Alafia Street, Mushin, Lagos",
          previousSchool: "Depeak Nursery",
          nextOfKin: "Samuel James",
          nextOfKinPhone: "0801-222-3333",
          healthCondition: "None",
          parentSignature: "Samuel James",
          signatureDate: "2026-02-01"
        },
        {
          studentId: "STU-2026-1003",
          admissionNo: "PAK3456",
          registrationDate: new Date().toISOString(),
          status: "Active",
          firstName: "Adalu",
          middleName: "Kereke",
          lastName: "Okoro",
          dateOfBirth: "2012-11-21",
          sex: "Male",
          stateOfOrigin: "Imo",
          religion: "Christianity",
          class: "JSS 2",
          telNo: "0703-444-5555",
          emailAddress: "adalu.okoro@example.com",
          contactAddress: "24 Market Road, Mushin, Lagos",
          previousSchool: "Grace Model School",
          nextOfKin: "Ngozi Okoro",
          nextOfKinPhone: "0810-777-8888",
          healthCondition: "None",
          parentSignature: "Ngozi Okoro",
          signatureDate: "2026-02-01"
        }
      ]
    },
    {
      file: settingsFile,
      value: {
        schoolName: "Depeak Academy",
        shortName: "Depeak",
        address: "",
        phone: "",
        email: "admissions@depeakacademy.com.ng",
        website: "www.depeakacademy.com.ng",
        academicYear: "2025/2026",
        term: "First Term",
        admissionFee: "",
        currency: "NGN",
        allowRegistrations: true,
        enableEmail: false,
        enableSms: false,
        idPrefix: "STU",
        idPadding: 4,
        updatedAt: new Date().toISOString()
      }
    },
    { file: metaFile, value: { studentCounter: 1000, idPrefix: "STU", idPadding: 4 } },
    {
      file: resultsFile,
      value: [
        {
          admissionNo: "PAK1234",
          name: "John Emeka Doe",
          class: "JSS 2",
          term: "2nd Term",
          session: "2024/2025",
          position: "5th",
          subjects: [
            { name: "English", score: 78 },
            { name: "Mathematics", score: 65 },
            { name: "Science", score: 74 }
          ],
          average: 72,
          remark: "Good performance"
        },
        {
          admissionNo: "PAK2345",
          name: "Mary Chidera James",
          class: "JSS 1",
          term: "2nd Term",
          session: "2024/2025",
          position: "2nd",
          subjects: [
            { name: "English", score: 82 },
            { name: "Mathematics", score: 79 },
            { name: "Science", score: 85 }
          ],
          average: 82,
          remark: "Excellent performance"
        },
        {
          admissionNo: "PAK3456",
          name: "Adalu Kereke Okoro",
          class: "JSS 2",
          term: "2nd Term",
          session: "2024/2025",
          position: "7th",
          subjects: [
            { name: "English", score: 70 },
            { name: "Mathematics", score: 80 },
            { name: "Science", score: 86 },
            { name: "CCA", score: 86 },
            { name: "Social", score: 86 }
          ],
          average: 82,
          remark: "Very good"
        }
      ]
    }
  ];

  for (const item of defaults) {
    try {
      await fs.access(item.file);
    } catch {
      await writeJson(item.file, item.value);
    }
  }
}
