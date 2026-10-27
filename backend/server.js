// server.js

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
  console.error("JWT_SECRET is missing from the environment variables.");
  process.exit(1);
}

/* =====================================================
   CORS
===================================================== */

function setCorsHeaders(res, requestOrigin) {
  const configuredFrontendUrl = process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.replace(/\/+$/, "")
    : "";

  const allowedOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    configuredFrontendUrl
  ].filter(Boolean);

  if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    res.setHeader("Access-Control-Allow-Origin", requestOrigin);
    res.setHeader("Vary", "Origin");
  }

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
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });

  res.end(JSON.stringify(data));
}

/* =====================================================
   READ REQUEST BODY
===================================================== */

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    let tooLarge = false;

    req.on("data", (chunk) => {
      if (tooLarge) return;

      body += chunk.toString();

      if (body.length > 1_000_000) {
        tooLarge = true;
        reject(new Error("Request body is too large."));
      }
    });

    req.on("end", () => {
      if (tooLarge) return;

      if (!body) {
        resolve({});
        return;
      }

      try {
        const parsed = JSON.parse(body);

        if (
          !parsed ||
          typeof parsed !== "object" ||
          Array.isArray(parsed)
        ) {
          reject(new Error("Invalid JSON"));
          return;
        }

        resolve(parsed);
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });

    req.on("error", reject);
  });
}

/* =====================================================
   VALIDATION HELPERS
===================================================== */

function cleanString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeEmail(value) {
  return cleanString(value).toLowerCase();
}

function isValidEmail(email) {
  return (
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

function validatePersonName(name, label = "Name") {
  if (!name) return `${label} is required.`;

  if (name.length > 100) {
    return `${label} cannot exceed 100 characters.`;
  }

  return "";
}

function validatePhone(phone) {
  if (!phone) return "";

  if (phone.length > 25) {
    return "Phone number cannot exceed 25 characters.";
  }

  if (!/^\+?[\d\s().-]+$/.test(phone)) {
    return "Phone number contains invalid characters.";
  }

  const digits = phone.replace(/\D/g, "");

  if (digits.length < 7 || digits.length > 15) {
    return "Phone number must contain 7 to 15 digits.";
  }

  return "";
}

function validateEmailField(email) {
  if (!email) return "Email is required.";

  if (!isValidEmail(email)) {
    return "Please enter a valid email address.";
  }

  return "";
}

function validateExpectedClose(value) {
  if (value == null || value === "") {
    return {
      error: "",
      date: null
    };
  }

  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return {
      error: "Expected close date must use YYYY-MM-DD format.",
      date: null
    };
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    return {
      error: "Please enter a valid expected close date.",
      date: null
    };
  }

  return {
    error: "",
    date: parsed
  };
}

/* =====================================================
   AUTHENTICATION
===================================================== */

async function authenticate(req) {
  const authHeader = req.headers.authorization;

  if (
    !authHeader ||
    !authHeader.startsWith("Bearer ")
  ) {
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
   ADMIN AUTHORIZATION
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
===================================================== */

async function getActivities(req, res) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const where = user.role === "ADMIN"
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

  const organizationName = cleanString(
    body.organizationName
  );

  const name = cleanString(body.name);

  const email = normalizeEmail(body.email);

  const password =
    typeof body.password === "string"
      ? body.password
      : "";

  const confirmPassword =
    typeof body.confirmPassword === "string"
      ? body.confirmPassword
      : "";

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

  if (organizationName.length > 150) {
    return sendJson(res, 400, {
      message: "Organization name cannot exceed 150 characters."
    });
  }

  const nameError = validatePersonName(name, "Name");

  if (nameError) {
    return sendJson(res, 400, {
      message: nameError
    });
  }

  const emailError = validateEmailField(email);

  if (emailError) {
    return sendJson(res, 400, {
      message: emailError
    });
  }

  if (
    password.length < 6 ||
    password.length > 128
  ) {
    return sendJson(res, 400, {
      message: "Password must contain 6 to 128 characters."
    });
  }

  if (password !== confirmPassword) {
    return sendJson(res, 400, {
      message: "Passwords do not match."
    });
  }

  const existingUser = await prisma.user.findUnique({
    where: {
      email
    }
  });

  if (existingUser) {
    return sendJson(res, 409, {
      message: "An account with this email already exists."
    });
  }

  const hashedPassword = await bcrypt.hash(
    password,
    12
  );

  const organization = await prisma.organization.create({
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

  const user = organization.users[0];

  await createActivity({
    action: "CREATE",
    entityType: "ORGANIZATION",
    entityId: organization.id,
    description: `Organization "${organization.name}" was created.`,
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

  const email = normalizeEmail(body.email);

  const password =
    typeof body.password === "string"
      ? body.password
      : "";

  if (!email || !password) {
    return sendJson(res, 400, {
      message: "Email and password are required."
    });
  }

  if (!isValidEmail(email)) {
    return sendJson(res, 400, {
      message: "Please enter a valid email address."
    });
  }

  const user = await prisma.user.findUnique({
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

  const passwordValid = await bcrypt.compare(
    password,
    user.password
  );

  if (!passwordValid) {
    return sendJson(res, 401, {
      message: "Invalid email or password."
    });
  }

  const token = jwt.sign(
    {
      userId: user.id,
      organizationId: user.organizationId,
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
    description: `${user.name} logged into FlowSync.`,
    organizationId: user.organizationId,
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
      organizationId: user.organizationId,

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
  const user = await authenticate(req);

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
      organizationId: user.organizationId,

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
  const admin = await authenticateAdmin(req, res);

  if (!admin) return;

  const employees = await prisma.user.findMany({
    where: {
      organizationId: admin.organizationId,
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
  const admin = await authenticateAdmin(req, res);

  if (!admin) return;

  const body = await readBody(req);

  const name = cleanString(body.name);

  const email = normalizeEmail(body.email);

  const password =
    typeof body.password === "string"
      ? body.password
      : "";

  const nameError = validatePersonName(name, "Name");

  if (nameError) {
    return sendJson(res, 400, {
      message: nameError
    });
  }

  const emailError = validateEmailField(email);

  if (emailError) {
    return sendJson(res, 400, {
      message: emailError
    });
  }

  if (
    !password ||
    password.length < 6 ||
    password.length > 128
  ) {
    return sendJson(res, 400, {
      message: "Employee password must contain 6 to 128 characters."
    });
  }

  const existingUser = await prisma.user.findUnique({
    where: {
      email
    }
  });

  if (existingUser) {
    return sendJson(res, 409, {
      message: "An account with this email already exists."
    });
  }

  const hashedPassword = await bcrypt.hash(
    password,
    12
  );

  const employee = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role: "EMPLOYEE",
      organizationId: admin.organizationId
    }
  });

  await createActivity({
    action: "CREATE",
    entityType: "EMPLOYEE",
    entityId: employee.id,
    description: `Employee "${employee.name}" was created.`,
    organizationId: admin.organizationId,
    userId: admin.id
  });

  return sendJson(res, 201, {
    message: "Employee created successfully.",

    employee: safeUser(employee)
  });
}

async function updateEmployee(req, res, employeeId) {
  const admin = await authenticateAdmin(req, res);

  if (!admin) return;

  const body = await readBody(req);

  const name = cleanString(body.name);

  const email = normalizeEmail(body.email);

  const nameError = validatePersonName(name, "Name");

  if (nameError) {
    return sendJson(res, 400, {
      message: nameError
    });
  }

  const emailError = validateEmailField(email);

  if (emailError) {
    return sendJson(res, 400, {
      message: emailError
    });
  }

  const employee = await prisma.user.findFirst({
    where: {
      id: employeeId,
      organizationId: admin.organizationId,
      role: "EMPLOYEE"
    }
  });

  if (!employee) {
    return sendJson(res, 404, {
      message: "Employee not found."
    });
  }

  const emailOwner = await prisma.user.findFirst({
    where: {
      email,

      NOT: {
        id: employeeId
      }
    }
  });

  if (emailOwner) {
    return sendJson(res, 409, {
      message: "That email is already being used."
    });
  }

  const updatedEmployee = await prisma.user.update({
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
    description: `Employee "${updatedEmployee.name}" was updated.`,
    organizationId: admin.organizationId,
    userId: admin.id
  });

  return sendJson(res, 200, {
    message: "Employee updated successfully.",

    employee: safeUser(updatedEmployee)
  });
}

async function deleteEmployee(req, res, employeeId) {
  const admin = await authenticateAdmin(req, res);

  if (!admin) return;

  const employee = await prisma.user.findFirst({
    where: {
      id: employeeId,
      organizationId: admin.organizationId,
      role: "EMPLOYEE"
    }
  });

  if (!employee) {
    return sendJson(res, 404, {
      message: "Employee not found."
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
    description: `Employee "${employee.name}" was deleted.`,
    organizationId: admin.organizationId,
    userId: admin.id
  });

  return sendJson(res, 200, {
    message: "Employee deleted successfully."
  });
}

/* =====================================================
   CLIENTS
   Search by name, company and email.
===================================================== */

async function getClients(req, res) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const requestUrl = new URL(
    req.url,
    `http://${req.headers.host || "localhost"}`
  );

  const search = cleanString(
    requestUrl.searchParams.get("search") || ""
  );

  const where = {
    organizationId: user.organizationId
  };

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

function validateClientPayload(body) {
  const name = cleanString(body.name);

  const company = cleanString(body.company);

  const email = normalizeEmail(body.email);

  const phone = cleanString(body.phone);

  const address = cleanString(body.address);

  const nameError = validatePersonName(
    name,
    "Contact name"
  );

  if (nameError) {
    return {
      error: nameError
    };
  }

  if (company.length === 0) {
    return {
      error: "Company is required."
    };
  }

  if (company.length > 150) {
    return {
      error: "Company name cannot exceed 150 characters."
    };
  }

  const emailError = validateEmailField(email);

  if (emailError) {
    return {
      error: emailError
    };
  }

  const phoneError = validatePhone(phone);

  if (phoneError) {
    return {
      error: phoneError
    };
  }

  if (address.length > 250) {
    return {
      error: "Address cannot exceed 250 characters."
    };
  }

  return {
    data: {
      name,
      company,
      email,
      phone: phone || null,
      address: address || null
    }
  };
}

async function createClient(req, res) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const body = await readBody(req);

  const result = validateClientPayload(body);

  if (result.error) {
    return sendJson(res, 400, {
      message: result.error
    });
  }

  const client = await prisma.client.create({
    data: {
      ...result.data,
      organizationId: user.organizationId
    }
  });

  await createActivity({
    action: "CREATE",
    entityType: "CLIENT",
    entityId: client.id,
    description: `Client "${client.name}" from "${client.company}" was created.`,
    organizationId: user.organizationId,
    userId: user.id
  });

  return sendJson(res, 201, {
    message: "Client created successfully.",
    client
  });
}

async function updateClient(req, res, clientId) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const body = await readBody(req);

  const result = validateClientPayload(body);

  if (result.error) {
    return sendJson(res, 400, {
      message: result.error
    });
  }

  const existingClient = await prisma.client.findFirst({
    where: {
      id: clientId,
      organizationId: user.organizationId
    }
  });

  if (!existingClient) {
    return sendJson(res, 404, {
      message: "Client not found."
    });
  }

  const updatedClient = await prisma.client.update({
    where: {
      id: clientId
    },

    data: result.data
  });

  await createActivity({
    action: "UPDATE",
    entityType: "CLIENT",
    entityId: clientId,
    description: `Client "${updatedClient.name}" was updated.`,
    organizationId: user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message: "Client updated successfully.",
    client: updatedClient
  });
}

async function deleteClient(req, res, clientId) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const existingClient = await prisma.client.findFirst({
    where: {
      id: clientId,
      organizationId: user.organizationId
    }
  });

  if (!existingClient) {
    return sendJson(res, 404, {
      message: "Client not found."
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
    description: `Client "${existingClient.name}" was deleted.`,
    organizationId: user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message: "Client deleted successfully."
  });
}

/* =====================================================
   CONTACTS
   Search by name, email and designation.
===================================================== */

async function getContacts(req, res) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const requestUrl = new URL(
    req.url,
    `http://${req.headers.host || "localhost"}`
  );

  const search = cleanString(
    requestUrl.searchParams.get("search") || ""
  );

  const where = {
    organizationId: user.organizationId
  };

  if (search) {
    where.OR = [
      {
        name: {
          contains: search,
          mode: "insensitive"
        }
      },
      {
        email: {
          contains: search,
          mode: "insensitive"
        }
      },
      {
        designation: {
          contains: search,
          mode: "insensitive"
        }
      }
    ];
  }

  const contacts = await prisma.contact.findMany({
    where,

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

function validateContactPayload(body) {
  const name = cleanString(body.name);

  const email = normalizeEmail(body.email);

  const phone = cleanString(body.phone);

  const designation = cleanString(body.designation);

  const clientId = cleanString(body.clientId);

  const nameError = validatePersonName(
    name,
    "Contact name"
  );

  if (nameError) {
    return {
      error: nameError
    };
  }

  const emailError = validateEmailField(email);

  if (emailError) {
    return {
      error: emailError
    };
  }

  const phoneError = validatePhone(phone);

  if (phoneError) {
    return {
      error: phoneError
    };
  }

  if (designation.length > 100) {
    return {
      error: "Designation cannot exceed 100 characters."
    };
  }

  if (!clientId) {
    return {
      error: "Name, email and client are required."
    };
  }

  return {
    data: {
      name,
      email,
      phone: phone || null,
      designation: designation || null,
      clientId
    }
  };
}

async function createContact(req, res) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const body = await readBody(req);

  const result = validateContactPayload(body);

  if (result.error) {
    return sendJson(res, 400, {
      message: result.error
    });
  }

  const client = await prisma.client.findFirst({
    where: {
      id: result.data.clientId,
      organizationId: user.organizationId
    }
  });

  if (!client) {
    return sendJson(res, 404, {
      message: "Client not found in your organization."
    });
  }

  const contact = await prisma.contact.create({
    data: {
      ...result.data,
      organizationId: user.organizationId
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
    description: `Contact "${contact.name}" was created for client "${client.name}".`,
    organizationId: user.organizationId,
    userId: user.id
  });

  return sendJson(res, 201, {
    message: "Contact created successfully.",
    contact
  });
}

async function updateContact(req, res, contactId) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const body = await readBody(req);

  const result = validateContactPayload(body);

  if (result.error) {
    return sendJson(res, 400, {
      message: result.error
    });
  }

  const existingContact = await prisma.contact.findFirst({
    where: {
      id: contactId,
      organizationId: user.organizationId
    }
  });

  if (!existingContact) {
    return sendJson(res, 404, {
      message: "Contact not found."
    });
  }

  const client = await prisma.client.findFirst({
    where: {
      id: result.data.clientId,
      organizationId: user.organizationId
    }
  });

  if (!client) {
    return sendJson(res, 404, {
      message: "Client not found in your organization."
    });
  }

  const updatedContact = await prisma.contact.update({
    where: {
      id: contactId
    },

    data: result.data,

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
    description: `Contact "${updatedContact.name}" was updated.`,
    organizationId: user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message: "Contact updated successfully.",
    contact: updatedContact
  });
}

async function deleteContact(req, res, contactId) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const existingContact = await prisma.contact.findFirst({
    where: {
      id: contactId,
      organizationId: user.organizationId
    }
  });

  if (!existingContact) {
    return sendJson(res, 404, {
      message: "Contact not found."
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
    description: `Contact "${existingContact.name}" was deleted.`,
    organizationId: user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message: "Contact deleted successfully."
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

async function getDeals(req, res) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const requestUrl = new URL(
    req.url,
    `http://${req.headers.host || "localhost"}`
  );

  const search = cleanString(
    requestUrl.searchParams.get("search") || ""
  );

  const stage = cleanString(
    requestUrl.searchParams.get("stage") || ""
  ).toUpperCase();

  if (
    stage &&
    stage !== "ALL" &&
    !validDealStages.includes(stage)
  ) {
    return sendJson(res, 400, {
      message: "Invalid deal stage."
    });
  }

  const where = user.role === "ADMIN"
    ? {
        organizationId: user.organizationId
      }
    : {
        organizationId: user.organizationId,
        createdById: user.id
      };

  if (stage && stage !== "ALL") {
    where.stage = stage;
  }

  if (search) {
    where.OR = [
      {
        title: {
          contains: search,
          mode: "insensitive"
        }
      },
      {
        client: {
          is: {
            name: {
              contains: search,
              mode: "insensitive"
            }
          }
        }
      },
      {
        client: {
          is: {
            company: {
              contains: search,
              mode: "insensitive"
            }
          }
        }
      }
    ];
  }

  const deals = await prisma.deal.findMany({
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

  const totalPipelineValue = deals.reduce(
    (total, deal) =>
      total + Number(deal.value || 0),
    0
  );

  let employeePipeline = [];

  if (user.role === "ADMIN") {
    const employeeMap = new Map();

    deals.forEach((deal) => {
      if (!deal.createdBy) return;

      const employeeId = deal.createdBy.id;

      if (!employeeMap.has(employeeId)) {
        employeeMap.set(employeeId, {
          employeeId,
          employeeName: deal.createdBy.name,
          employeeEmail: deal.createdBy.email,
          dealCount: 0,
          pipelineValue: 0
        });
      }

      const employee = employeeMap.get(employeeId);

      employee.dealCount += 1;

      employee.pipelineValue += Number(
        deal.value || 0
      );
    });

    employeePipeline = Array.from(
      employeeMap.values()
    ).sort(
      (a, b) => b.pipelineValue - a.pipelineValue
    );
  }

  return sendJson(res, 200, {
    deals,
    totalPipelineValue,
    employeePipeline
  });
}

function validateDealPayload(body) {
  const title = cleanString(body.title);

  const clientId = cleanString(body.clientId);

  const stage = cleanString(
    body.stage || "LEAD"
  ).toUpperCase();

  const value =
    body.value === "" || body.value == null
      ? 0
      : Number(body.value);

  if (!title) {
    return {
      error: "Deal title is required."
    };
  }

  if (title.length > 150) {
    return {
      error: "Deal title cannot exceed 150 characters."
    };
  }

  if (!clientId) {
    return {
      error: "Deal title and client are required."
    };
  }

  if (!Number.isFinite(value) || value < 0) {
    return {
      error: "Deal value must be a valid non-negative number."
    };
  }

  if (!validDealStages.includes(stage)) {
    return {
      error: "Invalid deal stage."
    };
  }

  const expectedCloseResult = validateExpectedClose(
    body.expectedClose
  );

  if (expectedCloseResult.error) {
    return {
      error: expectedCloseResult.error
    };
  }

  return {
    data: {
      title,
      clientId,
      stage,
      value,
      expectedClose: expectedCloseResult.date
    }
  };
}

async function createDeal(req, res) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const body = await readBody(req);

  const result = validateDealPayload(body);

  if (result.error) {
    return sendJson(res, 400, {
      message: result.error
    });
  }

  const client = await prisma.client.findFirst({
    where: {
      id: result.data.clientId,
      organizationId: user.organizationId
    }
  });

  if (!client) {
    return sendJson(res, 404, {
      message: "Client not found in your organization."
    });
  }

  const deal = await prisma.deal.create({
    data: {
      ...result.data,
      organizationId: user.organizationId,
      createdById: user.id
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
    description: `Deal "${deal.title}" was created.`,
    organizationId: user.organizationId,
    userId: user.id
  });

  return sendJson(res, 201, {
    message: "Deal created successfully.",
    deal
  });
}

async function updateDeal(req, res, dealId) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const body = await readBody(req);

  const result = validateDealPayload(body);

  if (result.error) {
    return sendJson(res, 400, {
      message: result.error
    });
  }

  const dealWhere = user.role === "ADMIN"
    ? {
        id: dealId,
        organizationId: user.organizationId
      }
    : {
        id: dealId,
        organizationId: user.organizationId,
        createdById: user.id
      };

  const existingDeal = await prisma.deal.findFirst({
    where: dealWhere
  });

  if (!existingDeal) {
    return sendJson(res, 404, {
      message: "You are not allowed to modify this opportunity."
    });
  }

  const client = await prisma.client.findFirst({
    where: {
      id: result.data.clientId,
      organizationId: user.organizationId
    }
  });

  if (!client) {
    return sendJson(res, 404, {
      message: "Client not found in your organization."
    });
  }

  const updatedDeal = await prisma.deal.update({
    where: {
      id: dealId
    },

    data: result.data,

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
    description: `Deal "${updatedDeal.title}" was updated.`,
    organizationId: user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message: "Deal updated successfully.",
    deal: updatedDeal
  });
}

async function updateDealStage(req, res, dealId) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const body = await readBody(req);

  const stage = cleanString(body.stage).toUpperCase();

  if (!validDealStages.includes(stage)) {
    return sendJson(res, 400, {
      message: "Invalid deal stage."
    });
  }

  const dealWhere = user.role === "ADMIN"
    ? {
        id: dealId,
        organizationId: user.organizationId
      }
    : {
        id: dealId,
        organizationId: user.organizationId,
        createdById: user.id
      };

  const existingDeal = await prisma.deal.findFirst({
    where: dealWhere
  });

  if (!existingDeal) {
    return sendJson(res, 404, {
      message: "You are not allowed to modify this opportunity."
    });
  }

  const updatedDeal = await prisma.deal.update({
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
    description: `Deal "${updatedDeal.title}" moved to stage "${stage}".`,
    organizationId: user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message: "Deal stage updated successfully.",
    deal: updatedDeal
  });
}

async function deleteDeal(req, res, dealId) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  const dealWhere = user.role === "ADMIN"
    ? {
        id: dealId,
        organizationId: user.organizationId
      }
    : {
        id: dealId,
        organizationId: user.organizationId,
        createdById: user.id
      };

  const existingDeal = await prisma.deal.findFirst({
    where: dealWhere
  });

  if (!existingDeal) {
    return sendJson(res, 404, {
      message: "You are not allowed to delete this opportunity."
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
    description: `Deal "${existingDeal.title}" was deleted.`,
    organizationId: user.organizationId,
    userId: user.id
  });

  return sendJson(res, 200, {
    message: "Deal deleted successfully."
  });
}

/* =====================================================
   DASHBOARD ANALYTICS
===================================================== */

async function getDashboard(req, res) {
  const user = await authenticate(req);

  if (!user) {
    return sendJson(res, 401, {
      message: "Authentication required."
    });
  }

  if (!user.organizationId) {
    return sendJson(res, 403, {
      message: "Organization access required."
    });
  }

  const isAdmin = user.role === "ADMIN";

  const dealWhere = isAdmin
    ? {
        organizationId: user.organizationId
      }
    : {
        organizationId: user.organizationId,
        createdById: user.id
      };

  const [
    employees,
    clientsCount,
    contactsCount,
    deals
  ] = await Promise.all([
    isAdmin
      ? prisma.user.findMany({
          where: {
            organizationId: user.organizationId,
            role: "EMPLOYEE"
          },

          select: {
            id: true,
            name: true,
            email: true
          },

          orderBy: {
            name: "asc"
          }
        })
      : Promise.resolve([]),

    isAdmin
      ? prisma.client.count({
          where: {
            organizationId: user.organizationId
          }
        })
      : Promise.resolve(null),

    isAdmin
      ? prisma.contact.count({
          where: {
            organizationId: user.organizationId
          }
        })
      : Promise.resolve(null),

    prisma.deal.findMany({
      where: dealWhere,

      select: {
        id: true,
        title: true,
        value: true,
        stage: true,
        createdById: true,
        createdAt: true,
        expectedClose: true,
        clientId: true,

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
    })
  ]);

  function summarizeDeals(dealList) {
    const activeDeals = dealList.filter(
      (deal) =>
        deal.stage !== "WON" &&
        deal.stage !== "LOST"
    );

    const wonDeals = dealList.filter(
      (deal) => deal.stage === "WON"
    );

    const lostDeals = dealList.filter(
      (deal) => deal.stage === "LOST"
    );

    return {
      totalDeals: dealList.length,

      activeDeals: activeDeals.length,

      wonDeals: wonDeals.length,

      lostDeals: lostDeals.length,

      activePipelineValue: activeDeals.reduce(
        (total, deal) =>
          total + Number(deal.value || 0),
        0
      ),

      wonSalesValue: wonDeals.reduce(
        (total, deal) =>
          total + Number(deal.value || 0),
        0
      )
    };
  }

  const overview = summarizeDeals(deals);

  if (isAdmin) {
    overview.employees = employees.length;
    overview.clients = clientsCount;
    overview.contacts = contactsCount;
  }

  const stageDistribution = validDealStages.map(
    (stage) => {
      const stageDeals = deals.filter(
        (deal) => deal.stage === stage
      );

      return {
        stage,

        count: stageDeals.length,

        value: stageDeals.reduce(
          (total, deal) =>
            total + Number(deal.value || 0),
          0
        )
      };
    }
  );

  /* =====================================================
     FEATURE 4: EMPLOYEE PERFORMANCE
  ===================================================== */

  let employeePipeline = [];

  if (isAdmin) {
    employeePipeline = employees.map((employee) => {
      const employeeDeals = deals.filter(
        (deal) => deal.createdById === employee.id
      );

      return {
        id: employee.id,
        name: employee.name,
        email: employee.email,
        ...summarizeDeals(employeeDeals)
      };
    });
  }

  /* =====================================================
     FEATURE 1: MONTHLY DEAL TRENDS
  ===================================================== */

  const currentDate = new Date();

  const monthlyDealTrends = [];

  for (let offset = 5; offset >= 0; offset--) {
    const monthDate = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth() - offset,
      1
    );

    const targetYear = monthDate.getFullYear();

    const targetMonth = monthDate.getMonth();

    const monthlyDeals = deals.filter((deal) => {
      const createdAt = new Date(deal.createdAt);

      return (
        createdAt.getFullYear() === targetYear &&
        createdAt.getMonth() === targetMonth
      );
    });

    monthlyDealTrends.push({
      monthKey:
        `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`,

      month: monthDate.toLocaleDateString(
        "en-IN",
        {
          month: "short",
          year: "2-digit"
        }
      ),

      dealsCreated: monthlyDeals.length,

      dealValue: monthlyDeals.reduce(
        (total, deal) =>
          total + Number(deal.value || 0),
        0
      )
    });
  }

  /* =====================================================
     FEATURE 5: TOP CLIENTS AND OPPORTUNITIES
  ===================================================== */

  let topClients = [];

  let topOpportunities = [];

  if (isAdmin) {
    const clientMap = new Map();

    deals.forEach((deal) => {
      if (!deal.client) return;

      const client = deal.client;

      const value = Number(deal.value) || 0;

      if (!clientMap.has(client.id)) {
        clientMap.set(client.id, {
          id: client.id,
          name: client.name,
          company: client.company,

          totalDeals: 0,
          activeDeals: 0,
          wonDeals: 0,
          lostDeals: 0,

          totalDealValue: 0,
          activePipelineValue: 0,
          wonSalesValue: 0
        });
      }

      const summary = clientMap.get(client.id);

      summary.totalDeals += 1;

      summary.totalDealValue += value;

      if (deal.stage === "WON") {
        summary.wonDeals += 1;
        summary.wonSalesValue += value;
      } else if (deal.stage === "LOST") {
        summary.lostDeals += 1;
      } else {
        summary.activeDeals += 1;
        summary.activePipelineValue += value;
      }
    });

    topClients = Array.from(
      clientMap.values()
    )
      .sort(
        (a, b) =>
          b.totalDealValue - a.totalDealValue
      )
      .slice(0, 5);

    topOpportunities = deals
      .filter(
        (deal) =>
          deal.stage !== "WON" &&
          deal.stage !== "LOST"
      )
      .sort(
        (a, b) =>
          Number(b.value || 0) -
          Number(a.value || 0)
      )
      .slice(0, 5)
      .map((deal) => ({
        id: deal.id,
        title: deal.title,
        value: Number(deal.value) || 0,
        stage: deal.stage,

        clientName:
          deal.client?.name || "Unknown Client",

        clientCompany:
          deal.client?.company || "",

        employeeName:
          deal.createdBy?.name || "Unknown",

        employeeEmail:
          deal.createdBy?.email || "",

        expectedClose: deal.expectedClose
      }));
  }

  /* =====================================================
     FEATURE 6: SALES FORECASTING
  ===================================================== */

  const forecastStageProbabilities = {
    LEAD: 0.10,
    INTERESTED: 0.20,
    MEETING: 0.35,
    PROPOSAL: 0.60,
    NEGOTIATION: 0.80
  };

  const salesForecast = [];

  for (let offset = 0; offset < 6; offset++) {
    const monthDate = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth() + offset,
      1
    );

    const targetYear = monthDate.getFullYear();

    const targetMonth = monthDate.getMonth();

    const forecastDeals = deals.filter((deal) => {
      if (
        !deal.expectedClose ||
        deal.stage === "WON" ||
        deal.stage === "LOST"
      ) {
        return false;
      }

      const closeDate = new Date(
        deal.expectedClose
      );

      if (Number.isNaN(closeDate.getTime())) {
        return false;
      }

      return (
        closeDate.getFullYear() === targetYear &&
        closeDate.getMonth() === targetMonth
      );
    });

    const pipelineValue = forecastDeals.reduce(
      (total, deal) =>
        total + (Number(deal.value) || 0),
      0
    );

    const projectedRevenue = forecastDeals.reduce(
      (total, deal) => {
        const stage = String(
          deal.stage || ""
        ).toUpperCase();

        const probability =
          forecastStageProbabilities[stage] || 0;

        return (
          total +
          (Number(deal.value) || 0) * probability
        );
      },
      0
    );

    salesForecast.push({
      monthKey:
        `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`,

      month: monthDate.toLocaleDateString(
        "en-IN",
        {
          month: "short",
          year: "2-digit"
        }
      ),

      expectedDeals: forecastDeals.length,

      pipelineValue,

      projectedRevenue
    });
  }

  /* =====================================================
     DASHBOARD RESPONSE
  ===================================================== */

  return sendJson(res, 200, {
    user: {
      id: user.id,
      name: user.name,
      email: user.email
    },

    role: user.role,

    overview,

    stageDistribution,

    employeePipeline,

    monthlyDealTrends,

    topClients,

    topOpportunities,

    salesForecast
  });
}

/* =====================================================
   SERVER AND ROUTES
===================================================== */

const server = http.createServer(async (req, res) => {
  setCorsHeaders(res, req.headers.origin);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    const requestUrl = new URL(
      req.url,
      `http://${req.headers.host || "localhost"}`
    );

    const path = requestUrl.pathname;

    /* HEALTH */

    if (
      req.method === "GET" &&
      path === "/api/health"
    ) {
      return sendJson(res, 200, {
        success: true,
        message: "FlowSync backend is running."
      });
    }

    /* AUTH */

    if (
      req.method === "POST" &&
      path === "/api/auth/register"
    ) {
      return await register(req, res);
    }

    if (
      req.method === "POST" &&
      path === "/api/auth/login"
    ) {
      return await login(req, res);
    }

    if (
      req.method === "GET" &&
      path === "/api/auth/me"
    ) {
      return await getCurrentUser(req, res);
    }

    /* EMPLOYEES */

    if (
      req.method === "GET" &&
      path === "/api/employees"
    ) {
      return await getEmployees(req, res);
    }

    if (
      req.method === "POST" &&
      path === "/api/employees"
    ) {
      return await createEmployee(req, res);
    }

    if (
      req.method === "PUT" &&
      path.startsWith("/api/employees/")
    ) {
      const employeeId = path.split("/")[3];

      if (!employeeId) {
        return sendJson(res, 400, {
          message: "Employee ID is required."
        });
      }

      return await updateEmployee(
        req,
        res,
        employeeId
      );
    }

    if (
      req.method === "DELETE" &&
      path.startsWith("/api/employees/")
    ) {
      const employeeId = path.split("/")[3];

      if (!employeeId) {
        return sendJson(res, 400, {
          message: "Employee ID is required."
        });
      }

      return await deleteEmployee(
        req,
        res,
        employeeId
      );
    }

    /* CLIENTS */

    if (
      req.method === "GET" &&
      path === "/api/clients"
    ) {
      return await getClients(req, res);
    }

    if (
      req.method === "POST" &&
      path === "/api/clients"
    ) {
      return await createClient(req, res);
    }

    if (
      req.method === "PUT" &&
      path.startsWith("/api/clients/")
    ) {
      const clientId = path.split("/")[3];

      if (!clientId) {
        return sendJson(res, 400, {
          message: "Client ID is required."
        });
      }

      return await updateClient(
        req,
        res,
        clientId
      );
    }

    if (
      req.method === "DELETE" &&
      path.startsWith("/api/clients/")
    ) {
      const clientId = path.split("/")[3];

      if (!clientId) {
        return sendJson(res, 400, {
          message: "Client ID is required."
        });
      }

      return await deleteClient(
        req,
        res,
        clientId
      );
    }

    /* CONTACTS */

    if (
      req.method === "GET" &&
      path === "/api/contacts"
    ) {
      return await getContacts(req, res);
    }

    if (
      req.method === "POST" &&
      path === "/api/contacts"
    ) {
      return await createContact(req, res);
    }

    if (
      req.method === "PUT" &&
      path.startsWith("/api/contacts/")
    ) {
      const contactId = path.split("/")[3];

      if (!contactId) {
        return sendJson(res, 400, {
          message: "Contact ID is required."
        });
      }

      return await updateContact(
        req,
        res,
        contactId
      );
    }

    if (
      req.method === "DELETE" &&
      path.startsWith("/api/contacts/")
    ) {
      const contactId = path.split("/")[3];

      if (!contactId) {
        return sendJson(res, 400, {
          message: "Contact ID is required."
        });
      }

      return await deleteContact(
        req,
        res,
        contactId
      );
    }

    /* DEALS */

    if (
      req.method === "GET" &&
      path === "/api/deals"
    ) {
      return await getDeals(req, res);
    }

    if (
      req.method === "POST" &&
      path === "/api/deals"
    ) {
      return await createDeal(req, res);
    }

    /* Stage route must come before PUT /api/deals/:id. */

    if (
      req.method === "PUT" &&
      path.startsWith("/api/deals/") &&
      path.endsWith("/stage")
    ) {
      const dealId = path.split("/")[3];

      if (!dealId) {
        return sendJson(res, 400, {
          message: "Deal ID is required."
        });
      }

      return await updateDealStage(
        req,
        res,
        dealId
      );
    }

    if (
      req.method === "PUT" &&
      path.startsWith("/api/deals/")
    ) {
      const dealId = path.split("/")[3];

      if (!dealId) {
        return sendJson(res, 400, {
          message: "Deal ID is required."
        });
      }

      return await updateDeal(
        req,
        res,
        dealId
      );
    }

    if (
      req.method === "DELETE" &&
      path.startsWith("/api/deals/")
    ) {
      const dealId = path.split("/")[3];

      if (!dealId) {
        return sendJson(res, 400, {
          message: "Deal ID is required."
        });
      }

      return await deleteDeal(
        req,
        res,
        dealId
      );
    }

    /* ACTIVITIES */

    if (
      req.method === "GET" &&
      path === "/api/activities"
    ) {
      return await getActivities(req, res);
    }

    /* DASHBOARD ANALYTICS */

    if (
      req.method === "GET" &&
      path === "/api/dashboard"
    ) {
      return await getDashboard(req, res);
    }

    /* ROUTE NOT FOUND */

    return sendJson(res, 404, {
      message: "Route not found."
    });
  } catch (error) {
    console.error(error);

    if (res.headersSent) {
      return res.end();
    }

    if (error.message === "Invalid JSON") {
      return sendJson(res, 400, {
        message: "Invalid JSON request body."
      });
    }

    if (error.message === "Request body is too large.") {
      return sendJson(res, 413, {
        message: "Request body is too large."
      });
    }

    if (error.code === "P2002") {
      return sendJson(res, 409, {
        message: "A record with this information already exists."
      });
    }

    if (error.code === "P2025") {
      return sendJson(res, 404, {
        message: "Requested record was not found."
      });
    }

    return sendJson(res, 500, {
      message: "Internal server error."
    });
  }
});

/* =====================================================
   START SERVER
===================================================== */

server.listen(PORT, () => {
  console.log(`
=========================================
        FLOWSYNC BACKEND
=========================================

Server:
http://localhost:${PORT}

Health:
http://localhost:${PORT}/api/health

Clients Search:
http://localhost:${PORT}/api/clients?search=tech

Contacts Search:
http://localhost:${PORT}/api/contacts?search=manager

Sales Search:
http://localhost:${PORT}/api/deals?search=website

Sales Stage Filter:
http://localhost:${PORT}/api/deals?stage=PROPOSAL

Activities:
http://localhost:${PORT}/api/activities

Dashboard Analytics:
http://localhost:${PORT}/api/dashboard

=========================================
`);
});

/* =====================================================
   CLEAN SHUTDOWN
===================================================== */

process.on("SIGINT", async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await prisma.$disconnect();
  process.exit(0);
});