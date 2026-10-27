require("dotenv").config();

const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

// Demo-only accounts. These are intentionally separate from real user accounts.
const DEMO_PASSWORD = "FlowSync@2026";

const COMPANIES = [
  {
    key: "northstar",
    organizationName: "Northstar Digital Labs",
    admin: { name: "Nisha Kapoor", email: "admin.northstar@flowsync.test" },
    employees: [
      { name: "Aditi Sharma", email: "employee01.northstar@flowsync.test" },
      { name: "Rohan Verma", email: "employee02.northstar@flowsync.test" },
      { name: "Meera Iyer", email: "employee03.northstar@flowsync.test" },
      { name: "Kabir Shah", email: "employee04.northstar@flowsync.test" },
      { name: "Isha Patel", email: "employee05.northstar@flowsync.test" }
    ],
    clientCompanies: [
      "BrightPath Retail", "Vertex Health Systems", "GreenGrid Energy",
      "Summit Logistics", "UrbanNest Properties", "PixelCraft Media",
      "Nova Learning Group", "Aster Finance", "Orbit Foods",
      "Silverline Manufacturing", "CloudNine Security", "Cedarstone Hospitality",
      "Meridian Mobility", "TrueNorth Insurance", "BeaconWorks Analytics"
    ]
  },
  {
    key: "bluepeak",
    organizationName: "BluePeak Consulting",
    admin: { name: "Arjun Malhotra", email: "admin.bluepeak@flowsync.test" },
    employees: [
      { name: "Priya Nair", email: "employee01.bluepeak@flowsync.test" },
      { name: "Dev Singh", email: "employee02.bluepeak@flowsync.test" },
      { name: "Sara Khan", email: "employee03.bluepeak@flowsync.test" },
      { name: "Vivaan Joshi", email: "employee04.bluepeak@flowsync.test" },
      { name: "Tara Desai", email: "employee05.bluepeak@flowsync.test" }
    ],
    clientCompanies: [
      "MapleRock Technologies", "Everwell Clinics", "Cobalt Commerce",
      "Redwood Infrastructure", "Pioneer Travel Group", "Lumen Creative Studio",
      "SilverOak Education", "Clearwater Fintech", "Harvest Table Foods",
      "IronGate Manufacturing", "SafeHarbor Cybersecurity", "Willow Events Group",
      "MetroFleet Services", "Horizon Assurance", "InsightSpring Analytics"
    ]
  }
];

const CLIENT_PEOPLE = [
  "Aarav Mehta", "Diya Sharma", "Rohan Kapoor", "Ananya Iyer", "Kabir Verma",
  "Meera Joshi", "Arjun Nair", "Sara Khan", "Vivaan Patel", "Ishita Rao",
  "Dev Malhotra", "Tara Desai", "Neel Shah", "Kavya Reddy", "Reyansh Gupta"
];

const CONTACT_FIRST_NAMES = [
  "Aarav", "Diya", "Ishaan", "Ananya", "Vivaan",
  "Meera", "Kabir", "Sara", "Reyansh", "Kavya",
  "Arjun", "Ishita", "Rohan", "Tara", "Neel"
];

const CONTACT_LAST_NAMES = [
  "Sharma", "Mehta", "Patel", "Iyer", "Kapoor",
  "Nair", "Verma", "Desai", "Reddy", "Malhotra"
];

const CONTACT_ROLES = [
  "Operations Manager",
  "Sales Director",
  "Technology Lead",
  "Procurement Manager",
  "Finance Manager"
];

const CITIES = [
  "Pune, Maharashtra", "Mumbai, Maharashtra", "Bengaluru, Karnataka",
  "Hyderabad, Telangana", "Delhi, India", "Chennai, Tamil Nadu",
  "Jaipur, Rajasthan", "Ahmedabad, Gujarat", "Kolkata, West Bengal",
  "Noida, Uttar Pradesh"
];

const DEAL_TEMPLATES = [
  { service: "CRM Implementation", value: 420000, stage: "LEAD" },
  { service: "Website Redesign", value: 185000, stage: "INTERESTED" },
  { service: "Cloud Migration Package", value: 315000, stage: "MEETING" },
  { service: "Customer Analytics Dashboard", value: 245000, stage: "PROPOSAL" },
  { service: "Enterprise Support Renewal", value: 198000, stage: "NEGOTIATION" },
  { service: "Mobile Application Delivery", value: 560000, stage: "WON" },
  { service: "Marketing Automation Setup", value: 125000, stage: "LOST" }
];

function shiftedMonth(monthOffset, day = 15) {
  const now = new Date();
  const targetMonth = new Date(
    now.getFullYear(),
    now.getMonth() + monthOffset,
    1,
    12, 0, 0, 0
  );
  const safeDay = Math.min(day, 28);
  targetMonth.setDate(safeDay);
  return targetMonth;
}

function phoneFor(number) {
  return `+91 90000 ${String(10000 + number).slice(-5)}`;
}

async function ensureOrganization(name) {
  let organization = await prisma.organization.findFirst({
    where: { name },
    orderBy: { createdAt: "asc" }
  });

  if (!organization) {
    organization = await prisma.organization.create({
      data: { name }
    });
    console.log(`Created organization: ${name}`);
  }

  return organization;
}

async function ensureUser({ organizationId, name, email, role, passwordHash }) {
  const existing = await prisma.user.findUnique({
    where: { email }
  });

  if (existing && existing.organizationId !== organizationId) {
    throw new Error(
      `The demo email ${email} already belongs to a different organization. ` +
      "No account was moved or changed. Please use a fresh demo database or resolve that account first."
    );
  }

  if (existing) {
    // These reserved demo accounts are reset to the documented demo password on reruns.
    return prisma.user.update({
      where: { email },
      data: { name, role, password: passwordHash }
    });
  }

  return prisma.user.create({
    data: { organizationId, name, email, role, password: passwordHash }
  });
}

async function ensureClient({ organizationId, companyKey, index, company, employeeIndex }) {
  const email = `client${String(index + 1).padStart(2, "0")}.${companyKey}@flowsync.test`;
  const data = {
    name: CLIENT_PEOPLE[index % CLIENT_PEOPLE.length],
    company,
    email,
    phone: phoneFor(200 + (companyKey === "bluepeak" ? 100 : 0) + index),
    address: CITIES[index % CITIES.length],
    organizationId,
    createdAt: shiftedMonth(-(index % 6), 5 + (index % 20))
  };

  const existing = await prisma.client.findFirst({
    where: { organizationId, email }
  });

  const client = existing
    ? await prisma.client.update({ where: { id: existing.id }, data })
    : await prisma.client.create({ data });

  return { ...client, demoEmployeeIndex: employeeIndex };
}

async function ensureContact({ organizationId, companyKey, client, clientIndex, contactIndex }) {
  const email = `contact${String(clientIndex + 1).padStart(2, "0")}${contactIndex + 1}.${companyKey}@flowsync.test`;
  const firstName = CONTACT_FIRST_NAMES[(clientIndex * 5 + contactIndex) % CONTACT_FIRST_NAMES.length];
  const lastName = CONTACT_LAST_NAMES[(clientIndex + contactIndex) % CONTACT_LAST_NAMES.length];
  const data = {
    name: `${firstName} ${lastName}`,
    email,
    phone: phoneFor(500 + (companyKey === "bluepeak" ? 100 : 0) + clientIndex * 5 + contactIndex),
    designation: CONTACT_ROLES[contactIndex],
    clientId: client.id,
    organizationId,
    createdAt: shiftedMonth(-((clientIndex + contactIndex) % 6), 4 + contactIndex)
  };

  const existing = await prisma.contact.findFirst({
    where: { organizationId, email }
  });

  return existing
    ? prisma.contact.update({ where: { id: existing.id }, data })
    : prisma.contact.create({ data });
}

async function ensureDeal({ organizationId, companyKey, employee, employeeIndex, client, dealIndex }) {
  const template = DEAL_TEMPLATES[dealIndex];
  const title = `${template.service} — ${client.company}`;
  const closed = template.stage === "WON" || template.stage === "LOST";
  const expectedClose = closed
    ? shiftedMonth(template.stage === "WON" ? -1 : -2, 12 + employeeIndex)
    : shiftedMonth(1 + (dealIndex % 4), 12 + employeeIndex);

  const createdAt = shiftedMonth(-(dealIndex % 6), 3 + employeeIndex + dealIndex);
  const data = {
    title,
    value: template.value + employeeIndex * 12500 + (dealIndex % 3) * 7500,
    stage: template.stage,
    expectedClose,
    clientId: client.id,
    organizationId,
    createdById: employee.id,
    createdAt
  };

  const existing = await prisma.deal.findFirst({
    where: { organizationId, title }
  });

  return existing
    ? prisma.deal.update({ where: { id: existing.id }, data })
    : prisma.deal.create({ data });
}

async function ensureActivity({ organizationId, userId, action, entityType, entityId, description, createdAt }) {
  const existing = await prisma.activity.findFirst({
    where: { organizationId, userId, action, entityType, description }
  });

  if (existing) return existing;

  return prisma.activity.create({
    data: {
      organizationId,
      userId,
      action,
      entityType,
      entityId: entityId || null,
      description,
      createdAt
    }
  });
}

async function seedCompany(companyConfig, passwordHash) {
  const organization = await ensureOrganization(companyConfig.organizationName);
  const admin = await ensureUser({
    organizationId: organization.id,
    ...companyConfig.admin,
    role: "ADMIN",
    passwordHash
  });

  const employees = [];
  for (const employeeData of companyConfig.employees) {
    employees.push(await ensureUser({
      organizationId: organization.id,
      ...employeeData,
      role: "EMPLOYEE",
      passwordHash
    }));
  }

  const clients = [];
  for (let employeeIndex = 0; employeeIndex < employees.length; employeeIndex++) {
    for (let slot = 0; slot < 3; slot++) {
      const clientIndex = employeeIndex * 3 + slot;
      clients.push(await ensureClient({
        organizationId: organization.id,
        companyKey: companyConfig.key,
        index: clientIndex,
        company: companyConfig.clientCompanies[clientIndex],
        employeeIndex
      }));
    }
  }

  let contactsCreatedOrUpdated = 0;
  for (let clientIndex = 0; clientIndex < clients.length; clientIndex++) {
    for (let contactIndex = 0; contactIndex < 5; contactIndex++) {
      await ensureContact({
        organizationId: organization.id,
        companyKey: companyConfig.key,
        client: clients[clientIndex],
        clientIndex,
        contactIndex
      });
      contactsCreatedOrUpdated++;
    }
  }

  const deals = [];
  for (let employeeIndex = 0; employeeIndex < employees.length; employeeIndex++) {
    const employee = employees[employeeIndex];
    const employeeClients = clients.slice(employeeIndex * 3, employeeIndex * 3 + 3);

    for (let dealIndex = 0; dealIndex < DEAL_TEMPLATES.length; dealIndex++) {
      const client = employeeClients[dealIndex % employeeClients.length];
      deals.push(await ensureDeal({
        organizationId: organization.id,
        companyKey: companyConfig.key,
        employee,
        employeeIndex,
        client,
        dealIndex
      }));
    }

    const activityExamples = [
      {
        action: "CREATE", entityType: "CLIENT", entityId: employeeClients[0].id,
        description: `Added client account: ${employeeClients[0].company}.`
      },
      {
        action: "CREATE", entityType: "CONTACT", entityId: employeeClients[1].id,
        description: `Added and verified key contacts for ${employeeClients[1].company}.`
      },
      {
        action: "CREATE", entityType: "DEAL", entityId: deals[employeeIndex * DEAL_TEMPLATES.length].id,
        description: `Created a new opportunity for ${employeeClients[0].company}.`
      },
      {
        action: "UPDATE", entityType: "DEAL", entityId: deals[employeeIndex * DEAL_TEMPLATES.length + 3].id,
        description: `Sent a proposal and updated the sales stage for ${employeeClients[0].company}.`
      },
      {
        action: "UPDATE", entityType: "DEAL", entityId: deals[employeeIndex * DEAL_TEMPLATES.length + 5].id,
        description: `Successfully closed a sales opportunity with ${employeeClients[2].company}.`
      },
      {
        action: "CREATE", entityType: "ACTIVITY", entityId: employeeClients[2].id,
        description: `Scheduled a client follow-up with ${employeeClients[2].company}.`
      }
    ];

    for (let activityIndex = 0; activityIndex < activityExamples.length; activityIndex++) {
      const activity = activityExamples[activityIndex];
      await ensureActivity({
        organizationId: organization.id,
        userId: employee.id,
        ...activity,
        createdAt: shiftedMonth(-(activityIndex % 6), 5 + activityIndex)
      });
    }
  }

  await ensureActivity({
    organizationId: organization.id,
    userId: admin.id,
    action: "CREATE",
    entityType: "ORGANIZATION",
    entityId: organization.id,
    description: `Set up the ${companyConfig.organizationName} demo workspace and sales reporting.`,
    createdAt: shiftedMonth(-5, 5)
  });

  return {
    organization: organization.name,
    adminEmail: admin.email,
    employees: employees.length,
    clients: clients.length,
    contacts: contactsCreatedOrUpdated,
    deals: deals.length,
    activities: employees.length * 6 + 1
  };
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is missing. Add your PostgreSQL connection string to backend/.env first."
    );
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const results = [];

  for (const company of COMPANIES) {
    results.push(await seedCompany(company, passwordHash));
  }

  console.log("\n========== FLOWSYNC DEMO SEED COMPLETE ==========");
  for (const result of results) {
    console.log(`\n${result.organization}`);
    console.log(`  Admin:      ${result.adminEmail}`);
    console.log(`  Employees:  ${result.employees}`);
    console.log(`  Clients:    ${result.clients}`);
    console.log(`  Contacts:   ${result.contacts}`);
    console.log(`  Deals:      ${result.deals}`);
    console.log(`  Activities: ${result.activities}`);
  }
  console.log(`\nDemo password for all listed demo accounts: ${DEMO_PASSWORD}`);
  console.log("This script is safe to rerun; it does not delete existing data.");
  console.log("===============================================\n");
}

main()
  .catch((error) => {
    console.error("Demo data seeding failed:", error.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
