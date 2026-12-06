import {
  loginUser,
  getMe,
  getAllUsers,
  updatePassword,
  createEmployee,
  deleteEmployee,
  updateEmployee,
  resetEmployeePassword,
  setEmployeeAccess,
} from "../services/auth.service.js";

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    const result = await loginUser(email, password);
    res.json(result);
  } catch (err) {
    res.status(401).json({ error: err.message });
  }
};

export const me = async (req, res) => {
  try {
    const user = await getMe(req.user.id);
    res.json({ user });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
};

export const employees = async (req, res) => {
  try {
    const users = await getAllUsers(req.query.date || null);
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const updatePass = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    const result = await updatePassword(email, password);

    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

export const signupEmployee = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      designation,
      location,
      upi_id,
      base_salary,
      joining_date,
    } = req.body;

    // Required fields
    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ error: "Name, email and password are required" });
    }

    // Basic email format check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: "Invalid email format" });
    }

    // Password strength check
    if (password.length < 8) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters" });
    }

    const result = await createEmployee({
      name,
      email,
      password,
      designation,
      location,
      upi_id,
      base_salary,
      joining_date,
    });
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

export const removeEmployee = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!userId) return res.status(400).json({ error: "userId is required" });
    const result = await deleteEmployee(userId);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

export const editEmployee = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!userId) return res.status(400).json({ error: "userId is required" });
    const result = await updateEmployee(userId, req.body);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { userId } = req.params;
    const { password } = req.body;
    if (!userId) return res.status(400).json({ error: "userId is required" });
    if (!password) return res.status(400).json({ error: "Password is required" });
    const result = await resetEmployeePassword(userId, password);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

export const setAccess = async (req, res) => {
  try {
    const { userId } = req.params;
    const { active } = req.body;
    if (!userId) return res.status(400).json({ error: "userId is required" });
    if (typeof active !== "boolean") {
      return res.status(400).json({ error: "active must be true or false" });
    }
    const result = await setEmployeeAccess(userId, active);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};
