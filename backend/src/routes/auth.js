import { Router } from "express";
import * as authService from "../services/authService.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

/* 轻量登录态校验：token 被顶掉/过期时返回 401，前端据此清理会话并跳登录 */
router.get("/me", requireAuth, (req, res) => {
  res.json({ id: req.user.id, username: req.user.username, role: req.user.role });
});

router.post("/register", (req, res) => {
  const { username, password, invite_code } = req.body;
  const deviceId = req.headers["x-device-id"] || "";
  const result = authService.register(username, password, invite_code, deviceId);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.status(result.status).json(result.data);
});

router.post("/login", (req, res) => {
  const { username, password } = req.body;
  const deviceId = req.headers["x-device-id"] || "";
  const result = authService.login(username, password, deviceId);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result.data);
});

export default router;
