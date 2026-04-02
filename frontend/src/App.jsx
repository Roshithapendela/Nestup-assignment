import { useEffect, useRef, useState } from "react";
import API from "./services/api";
import "./App.css";

const FEEDBACK_TIMEOUT_MS = 2500;

const safeParseUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user")) ?? null;
  } catch {
    return null;
  }
};

const emptyLogin = {
  email: "",
  password: "",
};

const emptyRegister = {
  name: "",
  email: "",
  password: "",
  role: "member",
  skills: "",
};

const emptyWorkItem = {
  title: "",
  description: "",
  priority: "medium",
  requiredSkills: "",
  assignedTo: "",
};

const emptyDependency = {
  predecessor: "",
  successor: "",
  type: "full",
  threshold: 100,
};

function App() {
  const [authMode, setAuthMode] = useState("login");
  const [currentUser, setCurrentUser] = useState(safeParseUser);
  const [loginForm, setLoginForm] = useState(emptyLogin);
  const [registerForm, setRegisterForm] = useState(emptyRegister);
  const [workItemForm, setWorkItemForm] = useState(emptyWorkItem);
  const [dependencyForm, setDependencyForm] = useState(emptyDependency);
  const [users, setUsers] = useState([]);
  const [allWorkItems, setAllWorkItems] = useState([]);
  const [myWorkItems, setMyWorkItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [itemSavingId, setItemSavingId] = useState("");
  const [itemEdits, setItemEdits] = useState({});
  const [dashboardData, setDashboardData] = useState(null);
  const [animatedKpis, setAnimatedKpis] = useState({
    total: 0,
    inProgress: 0,
    blocked: 0,
    flow: 0,
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const kpiValuesRef = useRef({ total: 0, inProgress: 0, blocked: 0, flow: 0 });

  const isAdmin = currentUser?.role === "admin";
  const visibleItems = isAdmin ? allWorkItems : myWorkItems;
  const featuredItem = visibleItems[0] ?? null;
  const previewItems = visibleItems.slice(0, 3);

  const persistUser = (user) => {
    setCurrentUser(user);
    localStorage.setItem("user", JSON.stringify(user));
  };

  const scrollToSection = (id) => {
    const tryScroll = (attempt = 0) => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      if (attempt < 8) {
        window.setTimeout(() => tryScroll(attempt + 1), 60);
      }
    };

    tryScroll();
  };

  const resetUiState = () => {
    setAuthMode("login");
    setLoginForm(emptyLogin);
    setRegisterForm(emptyRegister);
    setWorkItemForm(emptyWorkItem);
    setDependencyForm(emptyDependency);
    setMessage("");
    setError("");
  };

  const handleGetStarted = () => {
    setError("");
    if (currentUser) {
      scrollToSection("workspace");
      setMessage("Opened workspace.");
      return;
    }

    setAuthMode("login");
    setMessage("Please login to continue.");
    scrollToSection("workspace");
    scrollToSection("auth");
  };

  const handleRestart = () => {
    resetUiState();

    if (currentUser) {
      refreshWorkspace();
      setMessage("Dashboard restarted.");
      return;
    }

    scrollToSection("workspace");
    scrollToSection("auth");
  };

  const handleLogout = () => {
    localStorage.removeItem("user");
    setCurrentUser(null);
    setUsers([]);
    setAllWorkItems([]);
    setMyWorkItems([]);
    setDashboardData(null);
    setItemEdits({});
    setMessage("Logged out successfully.");
    setAuthMode("login");
    scrollToSection("workspace");
    scrollToSection("auth");
  };

  const loadWorkspace = async (user) => {
    if (!user?.token) {
      return false;
    }

    setLoading(true);
    setError("");

    try {
      if (user.role === "admin") {
        const [workItemsResponse, usersResponse, dashboardResponse] =
          await Promise.all([
            API.get("/work-items"),
            API.get("/users"),
            API.get("/dashboard/admin"),
          ]);

        setAllWorkItems(workItemsResponse.data);
        setUsers(usersResponse.data);
        setDashboardData(dashboardResponse.data);
        setMyWorkItems([]);
      } else {
        const [workItemsResponse, dashboardResponse] = await Promise.all([
          API.get("/work-items/my"),
          API.get("/dashboard/member"),
        ]);
        setMyWorkItems(workItemsResponse.data);
        setDashboardData(dashboardResponse.data);
        setAllWorkItems([]);
        setUsers([]);
      }

      return true;
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Failed to load work items.",
      );
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadWorkspace(currentUser);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!message && !error) {
      return;
    }

    const timerId = window.setTimeout(() => {
      setMessage("");
      setError("");
    }, FEEDBACK_TIMEOUT_MS);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [message, error]);

  const refreshWorkspace = async () => {
    if (!currentUser) {
      setError("Please login first.");
      setAuthMode("login");
      scrollToSection("auth");
      return;
    }

    setMessage("");
    const ok = await loadWorkspace(currentUser);
    if (ok) {
      setMessage("Workspace refreshed.");
    }
  };

  const handleLoginSubmit = async (event) => {
    event.preventDefault();
    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      const { data } = await API.post("/users/login", loginForm);
      persistUser(data);
      setMessage(`Welcome back, ${data.name}.`);
      setLoginForm(emptyLogin);
      window.location.hash = "workspace";
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Login failed.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRegisterSubmit = async (event) => {
    event.preventDefault();
    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        ...registerForm,
        skills: registerForm.skills
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean),
      };

      const { data } = await API.post("/users/register", payload);
      persistUser(data);
      setMessage(`Account created for ${data.name}.`);
      setRegisterForm(emptyRegister);
      window.location.hash = "workspace";
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Registration failed.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleWorkItemSubmit = async (event) => {
    event.preventDefault();
    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        ...workItemForm,
        requiredSkills: workItemForm.requiredSkills
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean),
        assignedTo: workItemForm.assignedTo || undefined,
      };

      await API.post("/work-items", payload);
      setWorkItemForm(emptyWorkItem);
      setMessage("Work item created.");
      await refreshWorkspace();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to create work item.",
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleDependencySubmit = async (event) => {
    event.preventDefault();
    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      await API.post("/dependencies", {
        ...dependencyForm,
        threshold:
          dependencyForm.type === "full"
            ? 100
            : Number(dependencyForm.threshold),
      });

      setDependencyForm(emptyDependency);
      setMessage("Dependency created.");
      await refreshWorkspace();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to create dependency.",
      );
    } finally {
      setActionLoading(false);
    }
  };

  const totalItems = visibleItems.length;
  const blockedItems = visibleItems.filter(
    (item) => item.status === "blocked",
  ).length;
  const inProgressItems = visibleItems.filter(
    (item) => item.status === "in-progress",
  ).length;
  const completedItems = visibleItems.filter(
    (item) => item.status === "done",
  ).length;
  const averageProgress = totalItems
    ? Math.round(
        visibleItems.reduce((sum, item) => sum + (item.progress ?? 0), 0) /
          totalItems,
      )
    : 0;
  const adminDependencyCount = dashboardData?.graph?.length ?? 0;
  const memberBlockingCount = dashboardData?.blockingTasks?.length ?? 0;
  const flowMetric = isAdmin ? adminDependencyCount : memberBlockingCount;

  useEffect(() => {
    const nextValues = {
      total: totalItems,
      inProgress: inProgressItems,
      blocked: blockedItems,
      flow: flowMetric,
    };

    const startValues = kpiValuesRef.current;
    const duration = 520;
    const startTime = performance.now();
    let frameId;

    const tick = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);

      setAnimatedKpis({
        total: Math.round(
          startValues.total + (nextValues.total - startValues.total) * progress,
        ),
        inProgress: Math.round(
          startValues.inProgress +
            (nextValues.inProgress - startValues.inProgress) * progress,
        ),
        blocked: Math.round(
          startValues.blocked +
            (nextValues.blocked - startValues.blocked) * progress,
        ),
        flow: Math.round(
          startValues.flow + (nextValues.flow - startValues.flow) * progress,
        ),
      });

      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        kpiValuesRef.current = nextValues;
      }
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [totalItems, inProgressItems, blockedItems, flowMetric]);

  const assignedName = (assignedTo) => {
    if (!assignedTo) {
      return "Unassigned";
    }

    if (typeof assignedTo === "object") {
      return assignedTo.name || "Assigned user";
    }

    const matchedUser = users.find((user) => user._id === assignedTo);
    return matchedUser?.name || "Assigned user";
  };

  const assigneeDetails = (assignedTo) => {
    if (!assignedTo) {
      return { name: "Unassigned", role: null };
    }

    if (typeof assignedTo === "object") {
      const fallbackUser = users.find((user) => user._id === assignedTo._id);
      return {
        name: assignedTo.name || fallbackUser?.name || "Assigned user",
        role: assignedTo.role || fallbackUser?.role || null,
      };
    }

    const matchedUser = users.find((user) => user._id === assignedTo);
    if (matchedUser) {
      return { name: matchedUser.name, role: matchedUser.role || null };
    }

    if (currentUser?._id === assignedTo) {
      return { name: currentUser.name, role: currentUser.role || null };
    }

    return { name: "Assigned user", role: null };
  };

  const itemEditState = (item) => {
    return (
      itemEdits[item._id] || {
        progress: item.progress ?? 0,
        status: item.status || "in-progress",
        blockedReason: item.blockedReason || "",
      }
    );
  };

  const updateItemDraft = (item, patch) => {
    setItemEdits((previous) => ({
      ...previous,
      [item._id]: {
        ...itemEditState(item),
        ...patch,
      },
    }));
  };

  const handleWorkItemUpdate = async (item) => {
    const draft = itemEditState(item);
    const updatePath = isAdmin
      ? `/work-items/${item._id}/admin`
      : `/work-items/${item._id}/self`;

    setItemSavingId(item._id);
    setError("");
    setMessage("");

    try {
      await API.put(updatePath, {
        progress: Math.min(Math.max(Number(draft.progress) || 0, 0), 100),
        status: draft.status,
        blockedReason:
          draft.status === "blocked"
            ? draft.blockedReason || "Manually blocked"
            : "",
      });

      setItemEdits((previous) => {
        const next = { ...previous };
        delete next[item._id];
        return next;
      });

      await loadWorkspace(currentUser);
      setMessage("Work item updated.");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to update work item.",
      );
    } finally {
      setItemSavingId("");
    }
  };

  const workItemTitle = (itemId) => {
    const matched = allWorkItems.find(
      (item) => item._id === itemId?.toString(),
    );
    return matched?.title || "Work item";
  };

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="site-nav">
        <div className="brand-mark">
          <span>NS</span>
          <div>
            <strong>Nestup</strong>
            <p>team workflow hub</p>
          </div>
        </div>

        <nav className="nav-links" aria-label="Primary">
          <a href="#highlights">Features</a>
          <a href="#workspace">Workspace</a>
          <a href="#auth">Access</a>
        </nav>

        <div className="nav-actions">
          {currentUser ? (
            <button
              className="text-button"
              type="button"
              onClick={handleLogout}
            >
              Logout
            </button>
          ) : (
            <>
              <button
                className="text-button"
                type="button"
                onClick={handleRestart}
              >
                Restart
              </button>
              <button
                className="primary-button compact"
                type="button"
                onClick={handleGetStarted}
              >
                Get started
              </button>
            </>
          )}
        </div>
      </header>

      <main className="page-shell">
        {!currentUser ? (
          <>
            <section className="hero-grid">
              <div className="hero-copy">
                <p className="eyebrow">Workspace intelligence</p>
                <div className="hero-badge-row">
                  <span className="status-dot" />
                  <span>{isAdmin ? "Admin ready" : "Member ready"}</span>
                  <span className="muted-pill">Auto token auth</span>
                </div>
                <h1>Powerful team workflow for planning and delivery.</h1>
                <p className="hero-description">
                  A clean workspace for login, task assignment, dependency
                  management, and progress tracking. Use it like the polished
                  SaaS reference, but with Nestup data and behavior.
                </p>

                <div className="hero-actions">
                  <button
                    className="primary-button"
                    type="button"
                    onClick={handleGetStarted}
                  >
                    Get Started
                  </button>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={handleRestart}
                  >
                    Restart
                  </button>
                </div>

                <div className="mini-stats">
                  <article>
                    <strong>{totalItems}</strong>
                    <span>Visible items</span>
                  </article>
                  <article>
                    <strong>{blockedItems}</strong>
                    <span>Blocked</span>
                  </article>
                  <article>
                    <strong>{completedItems}</strong>
                    <span>Completed</span>
                  </article>
                </div>
              </div>

              <div className="hero-preview">
                <div className="preview-grid">
                  <div className="preview-card preview-card-a">
                    <span className="preview-chip">Sprint update</span>
                    <strong>Weekly reporting</strong>
                    <p>
                      Track assigned items, dependency gates, and progress in
                      one place.
                    </p>
                  </div>
                  <div className="preview-card preview-card-b">
                    <span className="preview-chip accent">Assigned today</span>
                    <strong>{featuredItem?.title || "No items yet"}</strong>
                    <p>
                      {featuredItem?.description ||
                        "Create work items to populate the board."}
                    </p>
                  </div>
                </div>

                <div className="dashboard-mock">
                  <div className="dashboard-mock-top">
                    <div>
                      <p>AppDev-style overview</p>
                      <h3>
                        {currentUser ? currentUser.name : "Your workspace"}
                      </h3>
                    </div>
                    <span className="role-pill">
                      {currentUser?.role || "guest"}
                    </span>
                  </div>

                  <div className="dashboard-mock-row">
                    <div>
                      <span>Items</span>
                      <strong>{totalItems}</strong>
                    </div>
                    <div>
                      <span>Blocked</span>
                      <strong>{blockedItems}</strong>
                    </div>
                    <div>
                      <span>Done</span>
                      <strong>{completedItems}</strong>
                    </div>
                  </div>

                  <div className="dashboard-list">
                    {(previewItems.length
                      ? previewItems
                      : featuredItem
                        ? [featuredItem]
                        : []
                    ).map((item) => (
                      <article key={item._id} className="dashboard-list-item">
                        <div>
                          <strong>{item.title}</strong>
                          <p>{assignedName(item.assignedTo)}</p>
                        </div>
                        <span className={`status-pill ${item.status}`}>
                          {item.status}
                        </span>
                      </article>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="logo-strip" aria-label="Trusted by">
              <span>Airtasker</span>
              <span>Shopify</span>
              <span>GitHub</span>
              <span>Pipedrive</span>
              <span>Razorpay</span>
            </section>

            <section className="feature-section" id="highlights">
              <div className="section-heading">
                <p className="eyebrow">Make, invite, start</p>
                <h2>Everything your team needs to coordinate work.</h2>
                <p>
                  A cleaner interface for the same backend capabilities: sign
                  in, assign, connect dependencies, and keep progress visible.
                </p>
              </div>

              <div className="feature-grid">
                <article className="feature-card">
                  <span className="feature-index">01</span>
                  <h3>Make</h3>
                  <p>
                    Create work items with priorities, skills, and ownership.
                  </p>
                </article>
                <article className="feature-card">
                  <span className="feature-index">02</span>
                  <h3>Invite</h3>
                  <p>
                    Add members, surface skills, and route work to the right
                    people.
                  </p>
                </article>
                <article className="feature-card">
                  <span className="feature-index">03</span>
                  <h3>Start off</h3>
                  <p>
                    Use dependency gates and progress rules to keep delivery
                    predictable.
                  </p>
                </article>
              </div>
            </section>
          </>
        ) : null}

        <section className="workspace-grid" id="workspace">
          <div className="workspace-panel">
            <div className="section-heading compact">
              <p className="eyebrow">Workspace</p>
              <h2>{isAdmin ? "Admin dashboard" : "Member dashboard"}</h2>
              <p>
                {currentUser
                  ? `Signed in as ${currentUser.name}. ${isAdmin ? "You can create work items and dependencies." : "You can review your assigned work items."}`
                  : "Log in or create an account to unlock the workspace."}
              </p>
            </div>

            {!currentUser ? (
              <div className="auth-card" id="auth">
                <div className="tab-bar">
                  <button
                    className={authMode === "login" ? "tab active" : "tab"}
                    onClick={() => setAuthMode("login")}
                    type="button"
                  >
                    Login
                  </button>
                  <button
                    className={authMode === "register" ? "tab active" : "tab"}
                    onClick={() => setAuthMode("register")}
                    type="button"
                  >
                    Register
                  </button>
                </div>

                {authMode === "login" ? (
                  <form className="form-stack" onSubmit={handleLoginSubmit}>
                    <label>
                      Email
                      <input
                        value={loginForm.email}
                        onChange={(event) =>
                          setLoginForm({
                            ...loginForm,
                            email: event.target.value,
                          })
                        }
                        type="email"
                        placeholder="you@example.com"
                        required
                      />
                    </label>
                    <label>
                      Password
                      <input
                        value={loginForm.password}
                        onChange={(event) =>
                          setLoginForm({
                            ...loginForm,
                            password: event.target.value,
                          })
                        }
                        type="password"
                        placeholder="Your password"
                        required
                      />
                    </label>
                    <button
                      className="primary-button"
                      type="submit"
                      disabled={actionLoading}
                    >
                      {actionLoading ? "Signing in..." : "Sign in"}
                    </button>
                  </form>
                ) : (
                  <form className="form-stack" onSubmit={handleRegisterSubmit}>
                    <label>
                      Full name
                      <input
                        value={registerForm.name}
                        onChange={(event) =>
                          setRegisterForm({
                            ...registerForm,
                            name: event.target.value,
                          })
                        }
                        type="text"
                        placeholder="Ravi Kumar"
                        required
                      />
                    </label>
                    <label>
                      Email
                      <input
                        value={registerForm.email}
                        onChange={(event) =>
                          setRegisterForm({
                            ...registerForm,
                            email: event.target.value,
                          })
                        }
                        type="email"
                        placeholder="you@example.com"
                        required
                      />
                    </label>
                    <label>
                      Password
                      <input
                        value={registerForm.password}
                        onChange={(event) =>
                          setRegisterForm({
                            ...registerForm,
                            password: event.target.value,
                          })
                        }
                        type="password"
                        placeholder="Create a password"
                        required
                      />
                    </label>
                    <label>
                      Role
                      <select
                        value={registerForm.role}
                        onChange={(event) =>
                          setRegisterForm({
                            ...registerForm,
                            role: event.target.value,
                          })
                        }
                      >
                        <option value="member">Member</option>
                        <option value="admin">Admin</option>
                      </select>
                    </label>
                    <label>
                      Skills
                      <input
                        value={registerForm.skills}
                        onChange={(event) =>
                          setRegisterForm({
                            ...registerForm,
                            skills: event.target.value,
                          })
                        }
                        type="text"
                        placeholder="React, Node, CSS"
                      />
                    </label>
                    <button
                      className="primary-button"
                      type="submit"
                      disabled={actionLoading}
                    >
                      {actionLoading ? "Creating account..." : "Create account"}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="dashboard">
                <div className="dashboard-head">
                  <div>
                    <p className="eyebrow">Workspace</p>
                    <h2>{isAdmin ? "All work items" : "My work items"}</h2>
                  </div>
                  <button
                    className="secondary-button"
                    onClick={refreshWorkspace}
                    type="button"
                    disabled={loading}
                  >
                    {loading ? "Refreshing..." : "Refresh"}
                  </button>
                </div>

                <section className="dashboard-kpi-grid">
                  <article className="kpi-card">
                    <div className="kpi-head">
                      <p>Total items</p>
                      <span className="kpi-trend positive">up</span>
                    </div>
                    <strong>{animatedKpis.total}</strong>
                    <span>Visible in your dashboard</span>
                  </article>
                  <article className="kpi-card">
                    <div className="kpi-head">
                      <p>In progress</p>
                      <span className="kpi-trend neutral">steady</span>
                    </div>
                    <strong>{animatedKpis.inProgress}</strong>
                    <span>Actively moving work</span>
                  </article>
                  <article className="kpi-card">
                    <div className="kpi-head">
                      <p>Blocked</p>
                      <span
                        className={`kpi-trend ${blockedItems > 0 ? "warning" : "positive"}`}
                      >
                        {blockedItems > 0 ? "watch" : "clear"}
                      </span>
                    </div>
                    <strong>{animatedKpis.blocked}</strong>
                    <span>Needs action or dependency clearance</span>
                  </article>
                  <article className="kpi-card">
                    <div className="kpi-head">
                      <p>{isAdmin ? "Dependency links" : "Blocking others"}</p>
                      <span className="kpi-trend neutral">live</span>
                    </div>
                    <strong>{animatedKpis.flow}</strong>
                    <span>
                      {isAdmin
                        ? "Active dependency graph edges"
                        : "Downstream tasks waiting on you"}
                    </span>
                  </article>
                </section>

                <section className="panel-card dashboard-focus-grid">
                  <article className="focus-block">
                    <p className="eyebrow">Delivery signal</p>
                    <h3>{averageProgress}% average progress</h3>
                    <p>
                      {averageProgress >= 70
                        ? "Execution pace looks strong. Focus on clearing remaining blockers."
                        : "Prioritize unblock actions and consistent progress updates this cycle."}
                    </p>
                  </article>
                  <article className="focus-block">
                    <p className="eyebrow">Immediate focus</p>
                    <h3>
                      {isAdmin
                        ? `${blockedItems} blocked work items`
                        : `${memberBlockingCount} tasks impacted by your updates`}
                    </h3>
                    <p>
                      {isAdmin
                        ? "Use dependency and assignee insights below to remove bottlenecks quickly."
                        : "Update your assigned items to help dependent work move forward faster."}
                    </p>
                  </article>
                </section>

                {isAdmin ? (
                  <div className="form-grid">
                    <form
                      className="panel-card form-stack"
                      onSubmit={handleWorkItemSubmit}
                    >
                      <div className="panel-title">
                        <h3>Create work item</h3>
                        <p>Assign a task to a teammate and set the priority.</p>
                      </div>

                      <label>
                        Title
                        <input
                          value={workItemForm.title}
                          onChange={(event) =>
                            setWorkItemForm({
                              ...workItemForm,
                              title: event.target.value,
                            })
                          }
                          type="text"
                          placeholder="Launch onboarding flow"
                          required
                        />
                      </label>
                      <label>
                        Description
                        <textarea
                          value={workItemForm.description}
                          onChange={(event) =>
                            setWorkItemForm({
                              ...workItemForm,
                              description: event.target.value,
                            })
                          }
                          placeholder="Define implementation steps and acceptance criteria."
                          rows="4"
                        />
                      </label>
                      <div className="split-row">
                        <label>
                          Priority
                          <select
                            value={workItemForm.priority}
                            onChange={(event) =>
                              setWorkItemForm({
                                ...workItemForm,
                                priority: event.target.value,
                              })
                            }
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="critical">Critical</option>
                          </select>
                        </label>
                        <label>
                          Assign to
                          <select
                            value={workItemForm.assignedTo}
                            onChange={(event) =>
                              setWorkItemForm({
                                ...workItemForm,
                                assignedTo: event.target.value,
                              })
                            }
                          >
                            <option value="">Unassigned</option>
                            {users.map((user) => (
                              <option key={user._id} value={user._id}>
                                {user.name} ({user.role})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <label>
                        Required skills
                        <input
                          value={workItemForm.requiredSkills}
                          onChange={(event) =>
                            setWorkItemForm({
                              ...workItemForm,
                              requiredSkills: event.target.value,
                            })
                          }
                          type="text"
                          placeholder="React, API, Testing"
                        />
                      </label>
                      <button
                        className="primary-button"
                        type="submit"
                        disabled={actionLoading}
                      >
                        {actionLoading ? "Saving..." : "Create work item"}
                      </button>
                    </form>

                    <form
                      className="panel-card form-stack"
                      onSubmit={handleDependencySubmit}
                    >
                      <div className="panel-title">
                        <h3>Create dependency</h3>
                        <p>
                          Block a successor until the predecessor reaches the
                          threshold.
                        </p>
                      </div>

                      <label>
                        Predecessor
                        <select
                          value={dependencyForm.predecessor}
                          onChange={(event) =>
                            setDependencyForm({
                              ...dependencyForm,
                              predecessor: event.target.value,
                            })
                          }
                          required
                        >
                          <option value="">Choose predecessor</option>
                          {allWorkItems.map((item) => (
                            <option key={item._id} value={item._id}>
                              {item.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Successor
                        <select
                          value={dependencyForm.successor}
                          onChange={(event) =>
                            setDependencyForm({
                              ...dependencyForm,
                              successor: event.target.value,
                            })
                          }
                          required
                        >
                          <option value="">Choose successor</option>
                          {allWorkItems.map((item) => (
                            <option key={item._id} value={item._id}>
                              {item.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="split-row">
                        <label>
                          Type
                          <select
                            value={dependencyForm.type}
                            onChange={(event) =>
                              setDependencyForm({
                                ...dependencyForm,
                                type: event.target.value,
                              })
                            }
                          >
                            <option value="full">Full</option>
                            <option value="partial">Partial</option>
                          </select>
                        </label>
                        <label>
                          Threshold
                          <input
                            value={dependencyForm.threshold}
                            onChange={(event) =>
                              setDependencyForm({
                                ...dependencyForm,
                                threshold: event.target.value,
                              })
                            }
                            type="number"
                            min="0"
                            max="100"
                            disabled={dependencyForm.type === "full"}
                          />
                        </label>
                      </div>
                      <button
                        className="primary-button"
                        type="submit"
                        disabled={actionLoading}
                      >
                        {actionLoading ? "Saving..." : "Create dependency"}
                      </button>
                    </form>
                  </div>
                ) : null}

                <section className="panel-card">
                  <div className="panel-title inline">
                    <div>
                      <h3>
                        {isAdmin ? "All work items" : "Assigned work items"}
                      </h3>
                      <p>
                        {isAdmin
                          ? "Everything in the queue, grouped by status and progress."
                          : "Tasks currently tied to your account."}
                      </p>
                    </div>
                    <span className="pill">{visibleItems.length} items</span>
                  </div>

                  {loading ? (
                    <p className="state-copy">Loading workspace...</p>
                  ) : null}

                  {!loading && visibleItems.length === 0 ? (
                    <p className="state-copy">No work items found yet.</p>
                  ) : null}

                  <div className="card-list">
                    {visibleItems.map((item) => {
                      const assignee = assigneeDetails(item.assignedTo);
                      const draft = itemEditState(item);

                      return (
                        <article className="work-card" key={item._id}>
                          <div className="work-card-top">
                            <div>
                              <h4>{item.title}</h4>
                              <p>
                                {item.description || "No description provided."}
                              </p>
                            </div>
                            <span className={`status-pill ${item.status}`}>
                              {item.status}
                            </span>
                          </div>

                          <div className="meta-row">
                            <span>Priority: {item.priority}</span>
                            <span className="assignee-highlight">
                              <span>Assigned: {assignee.name}</span>
                              {assignee.role ? (
                                <span
                                  className={`assignee-role ${assignee.role}`}
                                >
                                  {assignee.role}
                                </span>
                              ) : null}
                            </span>
                          </div>

                          <div
                            className="progress-shell"
                            aria-label={`Progress ${item.progress}%`}
                          >
                            <div className="progress-track">
                              <div
                                className="progress-fill"
                                style={{
                                  width: `${Math.min(item.progress ?? 0, 100)}%`,
                                }}
                              />
                            </div>
                            <span>{item.progress ?? 0}%</span>
                          </div>

                          <div className="update-controls">
                            <div className="update-grid">
                              <label>
                                Progress
                                <input
                                  type="range"
                                  min="0"
                                  max="100"
                                  value={draft.progress}
                                  onChange={(event) =>
                                    updateItemDraft(item, {
                                      progress: Number(event.target.value),
                                    })
                                  }
                                />
                              </label>
                              <label>
                                Status
                                <select
                                  value={draft.status}
                                  onChange={(event) =>
                                    updateItemDraft(item, {
                                      status: event.target.value,
                                    })
                                  }
                                >
                                  <option value="blocked">Blocked</option>
                                  <option value="in-progress">
                                    In progress
                                  </option>
                                  <option value="done">Done</option>
                                </select>
                              </label>
                            </div>

                            {draft.status === "blocked" ? (
                              <label className="blocked-input">
                                Blocked reason
                                <input
                                  type="text"
                                  value={draft.blockedReason}
                                  onChange={(event) =>
                                    updateItemDraft(item, {
                                      blockedReason: event.target.value,
                                    })
                                  }
                                  placeholder="Why is this blocked?"
                                />
                              </label>
                            ) : null}

                            <div className="update-row">
                              <span className="pill">
                                Draft: {draft.progress}%
                              </span>
                              <button
                                className="secondary-button"
                                type="button"
                                onClick={() => handleWorkItemUpdate(item)}
                                disabled={itemSavingId === item._id}
                              >
                                {itemSavingId === item._id
                                  ? "Updating..."
                                  : "Save update"}
                              </button>
                            </div>
                          </div>

                          {Array.isArray(item.requiredSkills) &&
                          item.requiredSkills.length ? (
                            <div className="skill-row">
                              {item.requiredSkills.map((skill) => (
                                <span className="soft-pill" key={skill}>
                                  {skill}
                                </span>
                              ))}
                            </div>
                          ) : null}

                          {item.blockedReason ? (
                            <p className="blocked-note">
                              Blocked reason: {item.blockedReason}
                            </p>
                          ) : null}
                        </article>
                      );
                    })}
                  </div>
                </section>

                <section className="panel-card">
                  <div className="panel-title inline">
                    <div>
                      <h3>Process visualization</h3>
                      <p>
                        Dependency links, bottlenecks, and workload signals.
                      </p>
                    </div>
                  </div>

                  {isAdmin ? (
                    <div className="viz-grid">
                      <div>
                        <p className="state-copy">
                          Bottlenecks: {dashboardData?.bottlenecks?.length ?? 0}
                        </p>
                        <div className="viz-list">
                          {Object.entries(dashboardData?.workload || {})
                            .length ? (
                            Object.entries(dashboardData.workload).map(
                              ([name, count]) => (
                                <div className="viz-item" key={name}>
                                  <strong>{name}</strong>
                                  <span>{count} items</span>
                                </div>
                              ),
                            )
                          ) : (
                            <p className="state-copy">No workload data yet.</p>
                          )}
                        </div>
                      </div>

                      <div>
                        <p className="state-copy">Dependency links</p>
                        <div className="viz-list">
                          {dashboardData?.graph?.length ? (
                            dashboardData.graph.map((edge, index) => (
                              <div
                                className="viz-item"
                                key={`${edge.from}-${edge.to}-${index}`}
                              >
                                <strong>
                                  {workItemTitle(edge.from)} →{" "}
                                  {workItemTitle(edge.to)}
                                </strong>
                                <span>
                                  {edge.type === "full"
                                    ? "Full (100%)"
                                    : `Partial (${edge.threshold}%)`}
                                </span>
                              </div>
                            ))
                          ) : (
                            <p className="state-copy">No dependencies yet.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="viz-list">
                      <p className="state-copy">
                        Tasks currently blocked by your work:{" "}
                        {dashboardData?.blockingTasks?.length ?? 0}
                      </p>
                      {dashboardData?.blockingTasks?.length ? (
                        dashboardData.blockingTasks.map((task) => (
                          <div className="viz-item" key={task._id}>
                            <strong>{task.title}</strong>
                            <span className={`status-pill ${task.status}`}>
                              {task.status}
                            </span>
                          </div>
                        ))
                      ) : (
                        <p className="state-copy">
                          No downstream blocked tasks right now.
                        </p>
                      )}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>

          <div className="workspace-side">
            <div className="session-card">
              {currentUser ? (
                <>
                  <div className="session-meta">
                    <span className="avatar">
                      {currentUser.name?.charAt(0)?.toUpperCase()}
                    </span>
                    <div>
                      <p className="session-label">Signed in as</p>
                      <h3>{currentUser.name}</h3>
                      <p>{currentUser.email}</p>
                    </div>
                  </div>
                  <div className="session-tags">
                    <span className="pill">{currentUser.role}</span>
                    {Array.isArray(currentUser.skills) &&
                    currentUser.skills.length ? (
                      currentUser.skills.map((skill) => (
                        <span className="pill muted" key={skill}>
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="pill muted">No skills listed</span>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p className="session-label">Session</p>
                  <h3>Use the forms beside this panel to authenticate.</h3>
                  <p>
                    The frontend stores your JWT in localStorage and sends it
                    with every API request automatically.
                  </p>
                </>
              )}
            </div>

            <div className="session-card callout-card">
              <p className="session-label">Quick access</p>
              <h3>Start with a login or register flow.</h3>
              <p>
                The app follows the polished SaaS reference layout, but all
                controls are still wired to your existing Nestup backend.
              </p>
            </div>

            {currentUser ? (
              <div className="session-card side-fill-card">
                <p className="session-label">Live snapshot</p>
                <h3>{isAdmin ? "Operations pulse" : "Your delivery pulse"}</h3>

                <div className="snapshot-grid">
                  <div>
                    <span>Items</span>
                    <strong>{totalItems}</strong>
                  </div>
                  <div>
                    <span>Blocked</span>
                    <strong>{blockedItems}</strong>
                  </div>
                  <div>
                    <span>Done</span>
                    <strong>{completedItems}</strong>
                  </div>
                </div>

                <div
                  className="snapshot-track"
                  aria-label={`Average progress ${averageProgress}%`}
                >
                  <div
                    className="snapshot-fill"
                    style={{ width: `${Math.min(averageProgress, 100)}%` }}
                  />
                </div>

                <p className="state-copy">
                  {averageProgress}% average completion
                </p>
              </div>
            ) : null}
          </div>
        </section>
      </main>

      {message ? <div className="feedback success">{message}</div> : null}
      {error ? <div className="feedback error">{error}</div> : null}
    </div>
  );
}

export default App;
