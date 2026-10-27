require("dotenv").config();

const http = require("node:http");
const { URL } = require("node:url");

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const PORT = Number(process.env.PORT) || 5000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error("JWT_SECRET is missing from .env");
  process.exit(1);
}

/* =====================================================
   CORS
===================================================== */

function setCorsHeaders(res) {
  res.setHeader(
    "Access-Control-Allow-Origin",
    "http://localhost:5173"
  );

  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, DELETE, OPTIONS"
  );

  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization"
  );
}

/* =====================================================
   SEND JSON RESPONSE
===================================================== */

function sendJson(res, statusCode, data) {
  setCorsHeaders(res);

  res.writeHead(statusCode, {
    "Content-Type": "application/json"
  });

  res.end(JSON.stringify(data));
}

/* =====================================================
   READ REQUEST BODY
===================================================== */

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk.toString();
    });

    req.on("end", () => {
      if (!body) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });

    req.on("error", reject);
  });
}

/* =====================================================
   AUTHENTICATE USER USING JWT
===================================================== */

async function authenticate(req) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return null;
  }

  if (!authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.substring(7);

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded.userId) {
      return null;
    }

    const user = await prisma.user.findUnique({
      where: {
        id: decoded.userId
      },
      include: {
        organization: true
      }
    });

    return user || null;
  } catch {
    return null;
  }
}

/* =====================================================
   CHECK ADMIN
===================================================== */

async function authenticateAdmin(req, res) {
  const user = await authenticate(req);

  if (!user) {
    sendJson(res, 401, {
      message: "Authentication required."
    });

    return null;
  }

  if (user.role !== "ADMIN") {
    sendJson(res, 403, {
      message: "Only administrators can perform this operation."
    });

    return null;
  }

  return user;
}

/* =====================================================
   SAFE USER DATA
===================================================== */

function safeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    organizationId: user.organizationId,
    createdAt: user.createdAt
  };
}

/* =====================================================
   ACTIVITY TRACKING
===================================================== */

async function createActivity({
  action,
  entityType,
  entityId = null,
  description,
  organizationId,
  userId
}) {
  try {
    await prisma.activity.create({
      data: {
        action,
        entityType,
        entityId,
        description,
        organizationId,
        userId
      }
    });
  } catch (error) {
    console.error("Activity logging failed:", error);
  }
}

/* =====================================================
   GET ACTIVITIES

   ADMIN:
   sees activities from entire organization

   EMPLOYEE:
   sees only their own activities
===================================================== */

async function getActivities(req, res) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const where =
    user.role === "ADMIN"
      ? {
          organizationId: user.organizationId
        }
      : {
          organizationId: user.organizationId,
          userId: user.id
        };

  const activities = await prisma.activity.findMany({
    where,

    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    },

    orderBy: {
      createdAt: "desc"
    },

    take: 50
  });

  return sendJson(res, 200, {
    activities
  });
}

/* =====================================================
   REGISTER ORGANIZATION
===================================================== */

async function register(req, res) {
  const body = await readBody(req);

  const organizationName =
    String(body.organizationName || "").trim();

  const name =
    String(body.name || "").trim();

  const email =
    String(body.email || "")
      .trim()
      .toLowerCase();

  const password =
    String(body.password || "");

  const confirmPassword =
    String(body.confirmPassword || "");

  if (
    !organizationName ||
    !name ||
    !email ||
    !password ||
    !confirmPassword
  ) {
    return sendJson(res, 400, {
      message: "All fields are required."
    });
  }

  if (password.length < 6) {
    return sendJson(res, 400, {
      message: "Password must be at least 6 characters."
    });
  }

  if (password !== confirmPassword) {
    return sendJson(res, 400, {
      message: "Passwords do not match."
    });
  }

  const existingUser =
    await prisma.user.findUnique({
      where: {
        email
      }
    });

  if (existingUser) {
    return sendJson(res, 409, {
      message: "An account with this email already exists."
    });
  }

  const hashedPassword =
    await bcrypt.hash(password, 12);

  const organization =
    await prisma.organization.create({
      data: {
        name: organizationName,

        users: {
          create: {
            name,
            email,
            password: hashedPassword,
            role: "ADMIN"
          }
        }
      },

      include: {
        users: true
      }
    });

  const user =
    organization.users[0];

  await createActivity({
    action: "CREATE",
    entityType: "ORGANIZATION",
    entityId: organization.id,
    description:
      `Organization "${organization.name}" was created.`,
    organizationId: organization.id,
    userId: user.id
  });

  return sendJson(res, 201, {
    message: "Organization registered successfully.",

    organization: {
      id: organization.id,
      name: organization.name
    },

    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  });
}

/* =====================================================
   LOGIN
===================================================== */

async function login(req, res) {
  const body = await readBody(req);

  const email =
    String(body.email || "")
      .trim()
      .toLowerCase();

  const password =
    String(body.password || "");

  if (!email || !password) {
    return sendJson(res, 400, {
      message: "Email and password are required."
    });
  }

  const user =
    await prisma.user.findUnique({
      where: {
        email
      },

      include: {
        organization: true
      }
    });

  if (!user) {
    return sendJson(res, 401, {
      message: "Invalid email or password."
    });
  }

  const passwordValid =
    await bcrypt.compare(
      password,
      user.password
    );

  if (!passwordValid) {
    return sendJson(res, 401, {
      message: "Invalid email or password."
    });
  }

  const token =
    jwt.sign(
      {
        userId: user.id,
        organizationId:
          user.organizationId,
        role: user.role
      },

      JWT_SECRET,

      {
        expiresIn: "2h"
      }
    );

  await createActivity({
    action: "LOGIN",
    entityType: "USER",
    entityId: user.id,
    description:
      `${user.name} logged into FlowSync.`,
    organizationId:
      user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message: "Login successful.",

    token,

    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      organizationId:
        user.organizationId,

      organization: {
        id: user.organization.id,
        name: user.organization.name
      }
    }
  });
}

/* =====================================================
   CURRENT USER
===================================================== */

async function getCurrentUser(req, res) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  return sendJson(res, 200, {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      organizationId:
        user.organizationId,

      organization: {
        id: user.organization.id,
        name: user.organization.name
      }
    }
  });
}

/* =====================================================
   EMPLOYEES
===================================================== */

async function getEmployees(req, res) {
  const admin =
    await authenticateAdmin(req, res);

  if (!admin) {
    return;
  }

  const employees =
    await prisma.user.findMany({
      where: {
        organizationId:
          admin.organizationId,
        role: "EMPLOYEE"
      },

      orderBy: {
        createdAt: "desc"
      },

      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        organizationId: true,
        createdAt: true
      }
    });

  return sendJson(res, 200, {
    employees
  });
}

async function createEmployee(req, res) {
  const admin =
    await authenticateAdmin(req, res);

  if (!admin) {
    return;
  }

  const body =
    await readBody(req);

  const name =
    String(body.name || "").trim();

  const email =
    String(body.email || "")
      .trim()
      .toLowerCase();

  const password =
    String(body.password || "");

  if (!name || !email || !password) {
    return sendJson(res, 400, {
      message:
        "Name, email and password are required."
    });
  }

  if (password.length < 6) {
    return sendJson(res, 400, {
      message:
        "Employee password must be at least 6 characters."
    });
  }

  const existingUser =
    await prisma.user.findUnique({
      where: {
        email
      }
    });

  if (existingUser) {
    return sendJson(res, 409, {
      message:
        "An account with this email already exists."
    });
  }

  const hashedPassword =
    await bcrypt.hash(password, 12);

  const employee =
    await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: "EMPLOYEE",
        organizationId:
          admin.organizationId
      }
    });

  await createActivity({
    action: "CREATE",
    entityType: "EMPLOYEE",
    entityId: employee.id,
    description:
      `Employee "${employee.name}" was created.`,
    organizationId:
      admin.organizationId,
    userId: admin.id
  });

  return sendJson(res, 201, {
    message:
      "Employee created successfully.",

    employee:
      safeUser(employee)
  });
}

async function updateEmployee(
  req,
  res,
  employeeId
) {
  const admin =
    await authenticateAdmin(req, res);

  if (!admin) {
    return;
  }

  const body =
    await readBody(req);

  const name =
    String(body.name || "").trim();

  const email =
    String(body.email || "")
      .trim()
      .toLowerCase();

  if (!name || !email) {
    return sendJson(res, 400, {
      message:
        "Name and email are required."
    });
  }

  const employee =
    await prisma.user.findFirst({
      where: {
        id: employeeId,
        organizationId:
          admin.organizationId,
        role: "EMPLOYEE"
      }
    });

  if (!employee) {
    return sendJson(res, 404, {
      message:
        "Employee not found."
    });
  }

  const emailOwner =
    await prisma.user.findFirst({
      where: {
        email,

        NOT: {
          id: employeeId
        }
      }
    });

  if (emailOwner) {
    return sendJson(res, 409, {
      message:
        "That email is already being used."
    });
  }

  const updatedEmployee =
    await prisma.user.update({
      where: {
        id: employeeId
      },

      data: {
        name,
        email
      }
    });

  await createActivity({
    action: "UPDATE",
    entityType: "EMPLOYEE",
    entityId: employeeId,
    description:
      `Employee "${updatedEmployee.name}" was updated.`,
    organizationId:
      admin.organizationId,
    userId: admin.id
  });

  return sendJson(res, 200, {
    message:
      "Employee updated successfully.",

    employee:
      safeUser(updatedEmployee)
  });
}

async function deleteEmployee(
  req,
  res,
  employeeId
) {
  const admin =
    await authenticateAdmin(req, res);

  if (!admin) {
    return;
  }

  const employee =
    await prisma.user.findFirst({
      where: {
        id: employeeId,
        organizationId:
          admin.organizationId,
        role: "EMPLOYEE"
      }
    });

  if (!employee) {
    return sendJson(res, 404, {
      message:
        "Employee not found."
    });
  }

  await prisma.user.delete({
    where: {
      id: employeeId
    }
  });

  await createActivity({
    action: "DELETE",
    entityType: "EMPLOYEE",
    entityId: employeeId,
    description:
      `Employee "${employee.name}" was deleted.`,
    organizationId:
      admin.organizationId,
    userId: admin.id
  });

  return sendJson(res, 200, {
    message:
      "Employee deleted successfully."
  });
}

/* =====================================================
   CLIENTS
===================================================== */

async function getClients(req, res) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  // Read the search term from /api/clients?search=...
  const requestUrl = new URL(
    req.url,
    `http://${req.headers.host || "localhost"}`
  );

  const search = (
    requestUrl.searchParams.get("search") || ""
  ).trim();

  // Always restrict results to the authenticated user's organization.
  const where = {
    organizationId: user.organizationId
  };

  // Search client name, company, or email (case-insensitive).
  if (search) {
    where.OR = [
      {
        name: {
          contains: search,
          mode: "insensitive"
        }
      },
      {
        company: {
          contains: search,
          mode: "insensitive"
        }
      },
      {
        email: {
          contains: search,
          mode: "insensitive"
        }
      }
    ];
  }

  const clients = await prisma.client.findMany({
    where,
    orderBy: {
      createdAt: "desc"
    }
  });

  return sendJson(res, 200, {
    clients
  });
}

async function createClient(req, res) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const body =
    await readBody(req);

  const name =
    String(body.name || "").trim();

  const company =
    String(body.company || "").trim();

  const email =
    String(body.email || "")
      .trim()
      .toLowerCase();

  const phone =
    String(body.phone || "").trim();

  const address =
    String(body.address || "").trim();

  if (!name || !company || !email) {
    return sendJson(res, 400, {
      message:
        "Name, company and email are required."
    });
  }

  const client =
    await prisma.client.create({
      data: {
        name,
        company,
        email,
        phone: phone || null,
        address: address || null,
        organizationId:
          user.organizationId
      }
    });

  await createActivity({
    action: "CREATE",
    entityType: "CLIENT",
    entityId: client.id,
    description:
      `Client "${client.name}" from "${client.company}" was created.`,
    organizationId:
      user.organizationId,
    userId: user.id
  });

  return sendJson(res, 201, {
    message:
      "Client created successfully.",

    client
  });
}

async function updateClient(
  req,
  res,
  clientId
) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message:
        "Authentication required."
    });
  }

  const body =
    await readBody(req);

  const name =
    String(body.name || "").trim();

  const company =
    String(body.company || "").trim();

  const email =
    String(body.email || "")
      .trim()
      .toLowerCase();

  const phone =
    String(body.phone || "").trim();

  const address =
    String(body.address || "").trim();

  if (!name || !company || !email) {
    return sendJson(res, 400, {
      message:
        "Name, company and email are required."
    });
  }

  const existingClient =
    await prisma.client.findFirst({
      where: {
        id: clientId,
        organizationId:
          user.organizationId
      }
    });

  if (!existingClient) {
    return sendJson(res, 404, {
      message:
        "Client not found."
    });
  }

  const updatedClient =
    await prisma.client.update({
      where: {
        id: clientId
      },

      data: {
        name,
        company,
        email,
        phone: phone || null,
        address: address || null
      }
    });

  await createActivity({
    action: "UPDATE",
    entityType: "CLIENT",
    entityId: clientId,
    description:
      `Client "${updatedClient.name}" was updated.`,
    organizationId:
      user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message:
      "Client updated successfully.",

    client:
      updatedClient
  });
}

async function deleteClient(
  req,
  res,
  clientId
) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message:
        "Authentication required."
    });
  }

  const existingClient =
    await prisma.client.findFirst({
      where: {
        id: clientId,
        organizationId:
          user.organizationId
      }
    });

  if (!existingClient) {
    return sendJson(res, 404, {
      message:
        "Client not found."
    });
  }

  await prisma.client.delete({
    where: {
      id: clientId
    }
  });

  await createActivity({
    action: "DELETE",
    entityType: "CLIENT",
    entityId: clientId,
    description:
      `Client "${existingClient.name}" was deleted.`,
    organizationId:
      user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message:
      "Client deleted successfully."
  });
}

/* =====================================================
   CONTACTS
===================================================== */

async function getContacts(req, res) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message:
        "Authentication required."
    });
  }

  const contacts =
    await prisma.contact.findMany({
      where: {
        organizationId:
          user.organizationId
      },

      include: {
        client: {
          select: {
            id: true,
            name: true,
            company: true
          }
        }
      },

      orderBy: {
        createdAt: "desc"
      }
    });

  return sendJson(res, 200, {
    contacts
  });
}

async function createContact(req, res) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message:
        "Authentication required."
    });
  }

  const body =
    await readBody(req);

  const name =
    String(body.name || "").trim();

  const email =
    String(body.email || "")
      .trim()
      .toLowerCase();

  const phone =
    String(body.phone || "").trim();

  const designation =
    String(body.designation || "").trim();

  const clientId =
    String(body.clientId || "").trim();

  if (!name || !email || !clientId) {
    return sendJson(res, 400, {
      message:
        "Name, email and client are required."
    });
  }

  const client =
    await prisma.client.findFirst({
      where: {
        id: clientId,
        organizationId:
          user.organizationId
      }
    });

  if (!client) {
    return sendJson(res, 404, {
      message:
        "Client not found in your organization."
    });
  }

  const contact =
    await prisma.contact.create({
      data: {
        name,
        email,
        phone: phone || null,
        designation:
          designation || null,
        clientId,
        organizationId:
          user.organizationId
      },

      include: {
        client: {
          select: {
            id: true,
            name: true,
            company: true
          }
        }
      }
    });

  await createActivity({
    action: "CREATE",
    entityType: "CONTACT",
    entityId: contact.id,
    description:
      `Contact "${contact.name}" was created for client "${client.name}".`,
    organizationId:
      user.organizationId,
    userId: user.id
  });

  return sendJson(res, 201, {
    message:
      "Contact created successfully.",

    contact
  });
}

async function updateContact(
  req,
  res,
  contactId
) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message:
        "Authentication required."
    });
  }

  const body =
    await readBody(req);

  const name =
    String(body.name || "").trim();

  const email =
    String(body.email || "")
      .trim()
      .toLowerCase();

  const phone =
    String(body.phone || "").trim();

  const designation =
    String(body.designation || "").trim();

  const clientId =
    String(body.clientId || "").trim();

  if (!name || !email || !clientId) {
    return sendJson(res, 400, {
      message:
        "Name, email and client are required."
    });
  }

  const existingContact =
    await prisma.contact.findFirst({
      where: {
        id: contactId,
        organizationId:
          user.organizationId
      }
    });

  if (!existingContact) {
    return sendJson(res, 404, {
      message:
        "Contact not found."
    });
  }

  const client =
    await prisma.client.findFirst({
      where: {
        id: clientId,
        organizationId:
          user.organizationId
      }
    });

  if (!client) {
    return sendJson(res, 404, {
      message:
        "Client not found in your organization."
    });
  }

  const updatedContact =
    await prisma.contact.update({
      where: {
        id: contactId
      },

      data: {
        name,
        email,
        phone: phone || null,
        designation:
          designation || null,
        clientId
      },

      include: {
        client: {
          select: {
            id: true,
            name: true,
            company: true
          }
        }
      }
    });

  await createActivity({
    action: "UPDATE",
    entityType: "CONTACT",
    entityId: contactId,
    description:
      `Contact "${updatedContact.name}" was updated.`,
    organizationId:
      user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message:
      "Contact updated successfully.",

    contact:
      updatedContact
  });
}

async function deleteContact(
  req,
  res,
  contactId
) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message:
        "Authentication required."
    });
  }

  const existingContact =
    await prisma.contact.findFirst({
      where: {
        id: contactId,
        organizationId:
          user.organizationId
      },

      include: {
        client: {
          select: {
            name: true
          }
        }
      }
    });

  if (!existingContact) {
    return sendJson(res, 404, {
      message:
        "Contact not found."
    });
  }

  await prisma.contact.delete({
    where: {
      id: contactId
    }
  });

  await createActivity({
    action: "DELETE",
    entityType: "CONTACT",
    entityId: contactId,
    description:
      `Contact "${existingContact.name}" was deleted.`,
    organizationId:
      user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message:
      "Contact deleted successfully."
  });
}

/* =====================================================
   SALES / DEALS
===================================================== */

const validDealStages = [
  "LEAD",
  "INTERESTED",
  "MEETING",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
  "LOST"
];

/* =====================================================
   GET DEALS

   ADMIN:
   sees all organization deals

   EMPLOYEE:
   sees only deals created by themselves
===================================================== */

async function getDeals(req, res) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message:
        "Authentication required."
    });
  }

  const where =
    user.role === "ADMIN"
      ? {
          organizationId:
            user.organizationId
        }
      : {
          organizationId:
            user.organizationId,

          createdById:
            user.id
        };

  const deals =
    await prisma.deal.findMany({
      where,

      include: {
        client: {
          select: {
            id: true,
            name: true,
            company: true
          }
        },

        createdBy: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },

      orderBy: {
        createdAt: "desc"
      }
    });

  const totalPipelineValue =
    deals.reduce(
      (total, deal) =>
        total + Number(deal.value || 0),
      0
    );

  let employeePipeline = [];

  if (user.role === "ADMIN") {
    const employeeMap =
      new Map();

    deals.forEach((deal) => {
      if (!deal.createdBy) {
        return;
      }

      const employeeId =
        deal.createdBy.id;

      if (!employeeMap.has(employeeId)) {
        employeeMap.set(
          employeeId,
          {
            employeeId,
            employeeName:
              deal.createdBy.name,
            employeeEmail:
              deal.createdBy.email,
            dealCount: 0,
            pipelineValue: 0
          }
        );
      }

      const employee =
        employeeMap.get(employeeId);

      employee.dealCount += 1;

      employee.pipelineValue +=
        Number(deal.value || 0);
    });

    employeePipeline =
      Array.from(
        employeeMap.values()
      ).sort(
        (a, b) =>
          b.pipelineValue -
          a.pipelineValue
      );
  }

  return sendJson(res, 200, {
    deals,
    totalPipelineValue,
    employeePipeline
  });
}

/* =====================================================
   CREATE DEAL

   Both ADMIN and EMPLOYEE can create.

   createdById is ALWAYS taken from
   the authenticated user.
===================================================== */

async function createDeal(req, res) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message:
        "Authentication required."
    });
  }

  const body =
    await readBody(req);

  const title =
    String(body.title || "").trim();

  const value =
    Number(body.value || 0);

  const clientId =
    String(body.clientId || "").trim();

  const stage =
    String(
      body.stage || "LEAD"
    ).trim();

  let expectedClose = null;

  if (body.expectedClose) {
    const date =
      new Date(
        body.expectedClose
      );

    if (
      Number.isNaN(
        date.getTime()
      )
    ) {
      return sendJson(res, 400, {
        message:
          "Invalid expected close date."
      });
    }

    expectedClose = date;
  }

  if (!title || !clientId) {
    return sendJson(res, 400, {
      message:
        "Deal title and client are required."
    });
  }

  if (
    Number.isNaN(value) ||
    value < 0
  ) {
    return sendJson(res, 400, {
      message:
        "Deal value must be a valid positive number."
    });
  }

  if (
    !validDealStages.includes(
      stage
    )
  ) {
    return sendJson(res, 400, {
      message:
        "Invalid deal stage."
    });
  }

  const client =
    await prisma.client.findFirst({
      where: {
        id: clientId,
        organizationId:
          user.organizationId
      }
    });

  if (!client) {
    return sendJson(res, 404, {
      message:
        "Client not found in your organization."
    });
  }

  const deal =
    await prisma.deal.create({
      data: {
        title,
        value,
        stage,
        expectedClose,

        clientId,

        organizationId:
          user.organizationId,

        createdById:
          user.id
      },

      include: {
        client: {
          select: {
            id: true,
            name: true,
            company: true
          }
        },

        createdBy: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

  await createActivity({
    action: "CREATE",
    entityType: "DEAL",
    entityId: deal.id,
    description:
      `Deal "${deal.title}" was created.`,
    organizationId:
      user.organizationId,
    userId: user.id
  });

  return sendJson(res, 201, {
    message:
      "Deal created successfully.",

    deal
  });
}

/* =====================================================
   UPDATE DEAL

   ADMIN:
   can update any organization deal

   EMPLOYEE:
   can update only own deal
===================================================== */

async function updateDeal(
  req,
  res,
  dealId
) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message:
        "Authentication required."
    });
  }

  const body =
    await readBody(req);

  const title =
    String(body.title || "").trim();

  const value =
    Number(body.value || 0);

  const clientId =
    String(body.clientId || "").trim();

  const stage =
    String(
      body.stage || "LEAD"
    ).trim();

  let expectedClose = null;

  if (body.expectedClose) {
    const date =
      new Date(
        body.expectedClose
      );

    if (
      Number.isNaN(
        date.getTime()
      )
    ) {
      return sendJson(res, 400, {
        message:
          "Invalid expected close date."
      });
    }

    expectedClose = date;
  }

  if (!title || !clientId) {
    return sendJson(res, 400, {
      message:
        "Deal title and client are required."
    });
  }

  if (
    Number.isNaN(value) ||
    value < 0
  ) {
    return sendJson(res, 400, {
      message:
        "Deal value must be a valid positive number."
    });
  }

  if (
    !validDealStages.includes(
      stage
    )
  ) {
    return sendJson(res, 400, {
      message:
        "Invalid deal stage."
    });
  }

  const dealWhere =
    user.role === "ADMIN"
      ? {
          id: dealId,
          organizationId:
            user.organizationId
        }
      : {
          id: dealId,
          organizationId:
            user.organizationId,
          createdById:
            user.id
        };

  const existingDeal =
    await prisma.deal.findFirst({
      where:
        dealWhere
    });

  if (!existingDeal) {
    return sendJson(res, 404, {
      message:
        "You are not allowed to modify this opportunity."
    });
  }

  const client =
    await prisma.client.findFirst({
      where: {
        id: clientId,
        organizationId:
          user.organizationId
      }
    });

  if (!client) {
    return sendJson(res, 404, {
      message:
        "Client not found in your organization."
    });
  }

  const updatedDeal =
    await prisma.deal.update({
      where: {
        id: dealId
      },

      data: {
        title,
        value,
        stage,
        expectedClose,
        clientId
      },

      include: {
        client: {
          select: {
            id: true,
            name: true,
            company: true
          }
        },

        createdBy: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

  await createActivity({
    action: "UPDATE",
    entityType: "DEAL",
    entityId: dealId,
    description:
      `Deal "${updatedDeal.title}" was updated.`,
    organizationId:
      user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message:
      "Deal updated successfully.",

    deal:
      updatedDeal
  });
}

/* =====================================================
   UPDATE DEAL STAGE

   ADMIN:
   any organization deal

   EMPLOYEE:
   own deal only
===================================================== */

async function updateDealStage(
  req,
  res,
  dealId
) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message:
        "Authentication required."
    });
  }

  const body =
    await readBody(req);

  const stage =
    String(
      body.stage || ""
    ).trim();

  if (
    !validDealStages.includes(
      stage
    )
  ) {
    return sendJson(res, 400, {
      message:
        "Invalid deal stage."
    });
  }

  const dealWhere =
    user.role === "ADMIN"
      ? {
          id: dealId,
          organizationId:
            user.organizationId
        }
      : {
          id: dealId,
          organizationId:
            user.organizationId,
          createdById:
            user.id
        };

  const existingDeal =
    await prisma.deal.findFirst({
      where:
        dealWhere
    });

  if (!existingDeal) {
    return sendJson(res, 404, {
      message:
        "You are not allowed to modify this opportunity."
    });
  }

  const updatedDeal =
    await prisma.deal.update({
      where: {
        id: dealId
      },

      data: {
        stage
      },

      include: {
        client: {
          select: {
            id: true,
            name: true,
            company: true
          }
        },

        createdBy: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

  await createActivity({
    action: "STAGE_UPDATE",
    entityType: "DEAL",
    entityId: dealId,
    description:
      `Deal "${updatedDeal.title}" moved to stage "${stage}".`,
    organizationId:
      user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message:
      "Deal stage updated successfully.",

    deal:
      updatedDeal
  });
}

/* =====================================================
   DELETE DEAL

   ADMIN:
   can delete any organization deal

   EMPLOYEE:
   can delete only own deal
===================================================== */

async function deleteDeal(
  req,
  res,
  dealId
) {
  const user =
    await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message:
        "Authentication required."
    });
  }

  const dealWhere =
    user.role === "ADMIN"
      ? {
          id: dealId,
          organizationId:
            user.organizationId
        }
      : {
          id: dealId,
          organizationId:
            user.organizationId,
          createdById:
            user.id
        };

  const existingDeal =
    await prisma.deal.findFirst({
      where:
        dealWhere
    });

  if (!existingDeal) {
    return sendJson(res, 404, {
      message:
        "You are not allowed to delete this opportunity."
    });
  }

  await prisma.deal.delete({
    where: {
      id: dealId
    }
  });

  await createActivity({
    action: "DELETE",
    entityType: "DEAL",
    entityId: dealId,
    description:
      `Deal "${existingDeal.title}" was deleted.`,
    organizationId:
      user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message:
      "Deal deleted successfully."
  });
}

/* =====================================================
   SERVER
===================================================== */

const server =
  http.createServer(
    async (req, res) => {
      setCorsHeaders(res);

      if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
      }

      const requestUrl =
        new URL(
          req.url,
          `http://${req.headers.host || "localhost"}`
        );

      const path =
        requestUrl.pathname;

      try {
        /* =================================================
           HEALTH
        ================================================= */

        if (
          req.method === "GET" &&
          path === "/api/health"
        ) {
          return sendJson(
            res,
            200,
            {
              success: true,
              message:
                "FlowSync backend is running."
            }
          );
        }

        /* =================================================
           AUTH
        ================================================= */

        if (
          req.method === "POST" &&
          path === "/api/auth/register"
        ) {
          return await register(
            req,
            res
          );
        }

        if (
          req.method === "POST" &&
          path === "/api/auth/login"
        ) {
          return await login(
            req,
            res
          );
        }

        if (
          req.method === "GET" &&
          path === "/api/auth/me"
        ) {
          return await getCurrentUser(
            req,
            res
          );
        }

        /* =================================================
           EMPLOYEES
        ================================================= */

        if (
          req.method === "GET" &&
          path === "/api/employees"
        ) {
          return await getEmployees(
            req,
            res
          );
        }

        if (
          req.method === "POST" &&
          path === "/api/employees"
        ) {
          return await createEmployee(
            req,
            res
          );
        }

        if (
          req.method === "PUT" &&
          path.startsWith(
            "/api/employees/"
          )
        ) {
          const employeeId =
            path.split("/")[3];

          return await updateEmployee(
            req,
            res,
            employeeId
          );
        }

        if (
          req.method === "DELETE" &&
          path.startsWith(
            "/api/employees/"
          )
        ) {
          const employeeId =
            path.split("/")[3];

          return await deleteEmployee(
            req,
            res,
            employeeId
          );
        }

        /* =================================================
           CLIENTS
        ================================================= */

        if (
          req.method === "GET" &&
          path === "/api/clients"
        ) {
          return await getClients(
            req,
            res
          );
        }

        if (
          req.method === "POST" &&
          path === "/api/clients"
        ) {
          return await createClient(
            req,
            res
          );
        }

        if (
          req.method === "PUT" &&
          path.startsWith(
            "/api/clients/"
          )
        ) {
          const clientId =
            path.split("/")[3];

          return await updateClient(
            req,
            res,
            clientId
          );
        }

        if (
          req.method === "DELETE" &&
          path.startsWith(
            "/api/clients/"
          )
        ) {
          const clientId =
            path.split("/")[3];

          return await deleteClient(
            req,
            res,
            clientId
          );
        }

        /* =================================================
           CONTACTS
        ================================================= */

        if (
          req.method === "GET" &&
          path === "/api/contacts"
        ) {
          return await getContacts(
            req,
            res
          );
        }

        if (
          req.method === "POST" &&
          path === "/api/contacts"
        ) {
          return await createContact(
            req,
            res
          );
        }

        if (
          req.method === "PUT" &&
          path.startsWith(
            "/api/contacts/"
          )
        ) {
          const contactId =
            path.split("/")[3];

          return await updateContact(
            req,
            res,
            contactId
          );
        }

        if (
          req.method === "DELETE" &&
          path.startsWith(
            "/api/contacts/"
          )
        ) {
          const contactId =
            path.split("/")[3];

          return await deleteContact(
            req,
            res,
            contactId
          );
        }

        /* =================================================
           DEALS
        ================================================= */

        if (
          req.method === "GET" &&
          path === "/api/deals"
        ) {
          return await getDeals(
            req,
            res
          );
        }

        if (
          req.method === "POST" &&
          path === "/api/deals"
        ) {
          return await createDeal(
            req,
            res
          );
        }

        /*
          IMPORTANT:
          Stage route MUST come before
          normal PUT /api/deals/:id
        */

        if (
          req.method === "PUT" &&
          path.startsWith(
            "/api/deals/"
          ) &&
          path.endsWith("/stage")
        ) {
          const dealId =
            path.split("/")[3];

          return await updateDealStage(
            req,
            res,
            dealId
          );
        }

        if (
          req.method === "PUT" &&
          path.startsWith(
            "/api/deals/"
          )
        ) {
          const dealId =
            path.split("/")[3];

          return await updateDeal(
            req,
            res,
            dealId
          );
        }

        if (
          req.method === "DELETE" &&
          path.startsWith(
            "/api/deals/"
          )
        ) {
          const dealId =
            path.split("/")[3];

          return await deleteDeal(
            req,
            res,
            dealId
          );
        }

        /* =================================================
           ACTIVITIES
        ================================================= */

        if (
          req.method === "GET" &&
          path === "/api/activities"
        ) {
          return await getActivities(
            req,
            res
          );
        }

        /* =================================================
           ROUTE NOT FOUND
        ================================================= */

        return sendJson(
          res,
          404,
          {
            message:
              "Route not found."
          }
        );
      } catch (error) {
        console.error(error);

        if (
          error.code === "P2002"
        ) {
          return sendJson(
            res,
            409,
            {
              message:
                "A record with this information already exists."
            }
          );
        }

        if (
          error.code === "P2025"
        ) {
          return sendJson(
            res,
            404,
            {
              message:
                "Requested record was not found."
            }
          );
        }

        return sendJson(
          res,
          500,
          {
            message:
              "Internal server error."
          }
        );
      }
    }
  );

/* =====================================================
   START SERVER
===================================================== */

server.listen(
  PORT,
  () => {
    console.log(`
=========================================
        FLOWSYNC BACKEND
=========================================

Server:
http://localhost:${PORT}

Health:
http://localhost:${PORT}/api/health

Activities:
http://localhost:${PORT}/api/activities

=========================================
`);
  }
);

/* =====================================================
   CLEAN SHUTDOWN
===================================================== */

process.on(
  "SIGINT",
  async () => {
    await prisma.$disconnect();
    process.exit(0);
  }
);