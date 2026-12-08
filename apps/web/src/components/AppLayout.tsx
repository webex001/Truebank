import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import {
  Alert,
  AppBar,
  Box,
  Button,
  Chip,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Snackbar,
  Stack,
  Toolbar,
  Typography,
} from "@mui/material";
import { Suspense, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import type { LiveEvent } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { useFormat } from "../lib/format";
import {
  focusHeadingIfRequested,
  requestHeadingFocus,
} from "../lib/routeFocus";
import { useLiveEvents } from "../realtime/useLiveEvents";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";
import { LoadingBlock } from "./StatusViews";

const DRAWER_WIDTH = 248;

export function AppLayout() {
  const { t } = useTranslation();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const format = useFormat();
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [toast, setToast] = useState<string | null>(null);

  const liveStatus = useLiveEvents((event: LiveEvent) => {
    const { transaction } = event;
    const description = transaction.counterparty ?? transaction.description;
    if (event.type === "transaction.created") {
      setToast(
        t("live.newTransaction", {
          description,
          amount: format.money(
            transaction.amountMinor,
            transaction.currency,
            "exceptZero",
          ),
        }),
      );
    } else if (transaction.status === "REVERSED") {
      // A payment settling is routine (the lists update quietly), but money
      // coming back is worth telling the customer about.
      setToast(
        t("live.reversed", {
          description,
          amount: format.money(
            Math.abs(transaction.amountMinor),
            transaction.currency,
          ),
        }),
      );
    }
  });

  // After client-side navigation, move focus to the new page's heading so
  // keyboard and screen reader users start at the top of the new content.
  const firstRender = useRef(true);
  // Set when a nav link closes the phone drawer: the drawer's focus trap holds
  // focus until its closing animation ends, so the heading is focused after that.
  const closingForNavigation = useRef(false);
  useEffect(() => {
    if (mobileOpen) closingForNavigation.current = true;
    setMobileOpen(false);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    requestHeadingFocus();
    // If the page is already rendered (not lazy-loading), focus it now.
    focusHeadingIfRequested(
      document.querySelector<HTMLElement>("[data-page-heading]"),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs on navigation only
  }, [location.pathname]);

  const navItems = [
    {
      to: "/",
      label: t("nav.dashboard"),
      Icon: DashboardOutlinedIcon,
      end: true,
    },
    {
      to: "/accounts",
      label: t("nav.accounts"),
      Icon: AccountBalanceOutlinedIcon,
    },
    {
      to: "/transactions",
      label: t("nav.transactions"),
      Icon: ReceiptLongOutlinedIcon,
    },
    { to: "/transfer", label: t("nav.transfer"), Icon: SendOutlinedIcon },
    { to: "/loans", label: t("nav.loans"), Icon: PaymentsOutlinedIcon },
  ];

  const nav = (
    <Box>
      <Toolbar />
      <List sx={{ px: 1.5, py: 2 }}>
        {navItems.map(({ to, label, Icon, end }) => (
          <ListItem key={to} disablePadding>
            <ListItemButton
              component={NavLink}
              to={to}
              end={end}
              sx={{
                borderRadius: 1, // the theme radius, the same as buttons and inputs
                mb: 0.5,
                color: "text.secondary",
                "&.active": {
                  bgcolor: "primary.main",
                  color: "primary.contrastText",
                },
                "&.active .MuiListItemIcon-root": { color: "inherit" },
                "&.active:hover": { bgcolor: "primary.dark" },
              }}
            >
              <ListItemIcon sx={{ minWidth: 38 }}>
                <Icon fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary={label}
                slotProps={{ primary: { fontWeight: 500 } }}
              />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <Box
        component="a"
        href="#main"
        sx={{
          position: "absolute",
          left: 8,
          top: -48,
          zIndex: 2000,
          p: 1.5,
          bgcolor: "background.paper",
          color: "primary.main",
          borderRadius: 1,
          fontWeight: 600,
          "&:focus": { top: 8 },
        }}
      >
        {t("app.skipToContent")}
      </Box>

      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{
          zIndex: (theme) => theme.zIndex.drawer + 1,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Toolbar sx={{ gap: 1.5 }}>
          <IconButton
            ref={menuButton}
            edge="start"
            onClick={() => setMobileOpen(true)}
            aria-label={t("nav.openMenu")}
            sx={{ display: { md: "none" } }}
          >
            <MenuIcon />
          </IconButton>
          <Logo />
          <Box sx={{ flexGrow: 1 }} />
          <Chip
            size="small"
            variant="outlined"
            color={liveStatus === "open" ? "success" : "default"}
            label={
              liveStatus === "open"
                ? t("live.connected")
                : t("live.reconnecting")
            }
            icon={
              <Box
                component="span"
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  bgcolor:
                    liveStatus === "open" ? "success.main" : "text.disabled",
                  ml: "8px !important",
                }}
              />
            }
            sx={{ display: { xs: "none", sm: "inline-flex" } }}
          />
          <LanguageSwitcher />
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Typography
              sx={{ display: { xs: "none", md: "block" }, fontWeight: 500 }}
            >
              {user?.firstName} {user?.lastName}
            </Typography>
            <Button
              color="inherit"
              startIcon={<LogoutIcon />}
              aria-label={t("nav.signOut")}
              onClick={async () => {
                await signOut();
                void navigate("/sign-in");
              }}
            >
              {/* Text hidden on phones to save space; the aria-label keeps the name. */}
              <Box
                component="span"
                sx={{ display: { xs: "none", sm: "inline" } }}
              >
                {t("nav.signOut")}
              </Box>
            </Button>
          </Stack>
        </Toolbar>
      </AppBar>

      <Box
        component="nav"
        aria-label={t("nav.mainNav")}
        sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          // Dismissed without navigating (Escape / backdrop): return focus to the
          // menu button. After navigating, the effect above focuses the new page's
          // heading instead, so MUI's automatic focus restore is turned off.
          onClose={() => {
            setMobileOpen(false);
            menuButton.current?.focus();
          }}
          ModalProps={{ disableRestoreFocus: true }}
          slotProps={{
            transition: {
              onExited: () => {
                if (!closingForNavigation.current) return;
                closingForNavigation.current = false;
                document
                  .querySelector<HTMLElement>("[data-page-heading]")
                  ?.focus();
              },
            },
          }}
          sx={{
            display: { xs: "block", md: "none" },
            "& .MuiDrawer-paper": { width: DRAWER_WIDTH },
          }}
        >
          {nav}
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: "none", md: "block" },
            "& .MuiDrawer-paper": {
              width: DRAWER_WIDTH,
              boxSizing: "border-box",
              borderColor: "divider",
            },
          }}
        >
          {nav}
        </Drawer>
      </Box>

      <Box
        component="main"
        id="main"
        tabIndex={-1}
        sx={{
          flexGrow: 1,
          minWidth: 0,
          px: { xs: 2, sm: 3, md: 5 },
          py: { xs: 3, md: 4 },
          outline: "none",
        }}
      >
        <Toolbar />
        <Box sx={{ maxWidth: 1180, mx: "auto" }}>
          {/* Pages load lazily: keep the shell on screen while one downloads. */}
          <Suspense fallback={<LoadingBlock height={400} />}>
            <Outlet />
          </Suspense>
        </Box>
      </Box>

      <Snackbar
        open={toast !== null}
        autoHideDuration={5000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          role="status"
          severity="info"
          variant="filled"
          onClose={() => setToast(null)}
          sx={{ width: "100%" }}
        >
          {toast}
        </Alert>
      </Snackbar>
    </Box>
  );
}
