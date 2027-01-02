import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import './Navbar.css';
import { logout } from '../../../api/authApi';
import NotificationBell from '../../../components/common/NotificationBell/NotificationBell';
import { showSuccess } from '../../../utils/toast';
import { useTrainerBootstrap } from '../../../hooks/useTrainerBootstrap';
import { useTrainerCourses } from '../../../hooks/useTrainerCourses';

const links = [
    { name: 'Dashboard', to: '/trainer-dashboard', end: true, icon: 'bi-grid-fill' },
    { name: 'My Batches', to: '/trainer-dashboard/batches', icon: 'bi-people-fill' },
    { name: 'Students', to: '/trainer-dashboard/students', icon: 'bi-person-plus-fill' },
    { name: 'Class Studio', to: '/trainer-dashboard/class-studio', icon: 'bi-easel2-fill' },
    { name: 'Tasks', to: '/trainer-dashboard/tasks', icon: 'bi-journal-check' },
    { name: 'Daily Report', to: '/trainer-dashboard/daily-report', icon: 'bi-clipboard2-data' },
    { name: 'My Courses', to: '/trainer-dashboard/courses', icon: 'bi-book-half' },
];

const PAGE_TITLES = [
    { test: (path) => path === '/trainer-dashboard' || path === '/trainer-dashboard/', title: 'Dashboard', hint: 'Overview of your teaching day' },
    { test: (path) => path.startsWith('/trainer-dashboard/class-studio'), title: 'Class Studio', hint: 'Upload and present PDF slides inside ProgZ' },
    { test: (path) => path.startsWith('/trainer-dashboard/batches/') && path.includes('/classroom'), title: 'Classroom', hint: 'Live class session' },
    { test: (path) => path.startsWith('/trainer-dashboard/batches/'), title: 'Batch details', hint: 'Students, lessons, and attendance' },
    { test: (path) => path.startsWith('/trainer-dashboard/batches'), title: 'My Batches', hint: 'Assigned batches and progress' },
    { test: (path) => path.startsWith('/trainer-dashboard/students'), title: 'Students', hint: 'Request a student and wait for admin approval' },
    { test: (path) => path.startsWith('/trainer-dashboard/tasks/'), title: 'Task details', hint: 'Review student submissions' },
    { test: (path) => path.startsWith('/trainer-dashboard/tasks'), title: 'Tasks', hint: 'Assignments and submissions' },
    { test: (path) => path.startsWith('/trainer-dashboard/daily-report'), title: 'Daily Report', hint: 'Schedule and attendance for the day' },
    { test: (path) => path.startsWith('/trainer-dashboard/courses/new'), title: 'Create course', hint: 'Build a new curriculum' },
    { test: (path) => /\/trainer-dashboard\/courses\/[^/]+\/edit/.test(path), title: 'Edit course', hint: 'Update curriculum' },
    { test: (path) => path.startsWith('/trainer-dashboard/courses/'), title: 'Course', hint: 'Curriculum and lessons' },
    { test: (path) => path.startsWith('/trainer-dashboard/courses'), title: 'My Courses', hint: 'Your course library' },
    { test: (path) => path.startsWith('/trainer-dashboard/profile/edit'), title: 'Edit profile', hint: 'Update your trainer details' },
    { test: (path) => path.startsWith('/trainer-dashboard/profile'), title: 'Profile', hint: 'Account and alerts' },
];

const Navbar = () => {
    const { data } = useTrainerBootstrap();
    const { data: courses } = useTrainerCourses();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const dropdownRef = useRef(null);
    const searchRef = useRef(null);
    const navigate = useNavigate();
    const location = useLocation();

    const pageMeta = PAGE_TITLES.find((item) => item.test(location.pathname)) || {
        title: 'Trainer Portal',
        hint: 'ProgZ trainer workspace',
    };

    useEffect(() => {
        setIsProfileOpen(false);
        setIsMenuOpen(false);
        setSearchOpen(false);
        setSearch('');
    }, [location.pathname]);

    useEffect(() => {
        if (!isProfileOpen && !searchOpen) return;

        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsProfileOpen(false);
            }
            if (searchRef.current && !searchRef.current.contains(event.target)) {
                setSearchOpen(false);
            }
        };

        const handleEscape = (event) => {
            if (event.key === 'Escape') {
                setIsProfileOpen(false);
                setSearchOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [isProfileOpen, searchOpen]);

    const closeMenu = () => {
        setIsMenuOpen(false);
        setIsProfileOpen(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleGoProfile = () => {
        setIsProfileOpen(false);
        setIsMenuOpen(false);
        navigate('/trainer-dashboard/profile');
    };

    const handleLogout = async () => {
        setIsProfileOpen(false);
        setIsMenuOpen(false);
        try {
            await logout();
            showSuccess("Logged out successfully");
        } catch {
            showSuccess("Logged out successfully");
        } finally {
            navigate('/');
        }
    };

    const searchResults = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) return [];

        const pageHits = links
            .filter((link) => link.name.toLowerCase().includes(query))
            .map((link) => ({ id: link.to, label: link.name, hint: 'Page', to: link.to }));

        const batchHits = (data?.activeBatches || [])
            .filter((batch) =>
                `${batch.batchName || ''} ${batch.courseName || ''}`.toLowerCase().includes(query)
            )
            .slice(0, 5)
            .map((batch) => ({
                id: `batch-${batch.batchId}`,
                label: batch.batchName,
                hint: batch.courseName || 'Batch',
                to: `/trainer-dashboard/batches/${batch.batchId}`,
            }));

        const courseHits = (Array.isArray(courses) ? courses : [])
            .filter((course) => String(course.courseName || '').toLowerCase().includes(query))
            .slice(0, 5)
            .map((course) => {
                const courseId = course.courseId || course._id || course.id;
                return {
                    id: `course-${courseId}`,
                    label: course.courseName,
                    hint: 'Course',
                    to: `/trainer-dashboard/courses/${courseId}`,
                };
            });

        return [...pageHits, ...batchHits, ...courseHits].slice(0, 8);
    }, [search, data, courses]);

    const goToResult = (to) => {
        setSearch('');
        setSearchOpen(false);
        navigate(to);
    };

    const isProfileActive = location.pathname.startsWith('/trainer-dashboard/profile');
    const trainerName = data?.trainer?.name || 'Trainer';
    const trainerInitial = trainerName.charAt(0).toUpperCase();

    return (
        <>
            <aside className={`trainer-sidebar ${isMenuOpen ? 'is-open' : ''}`}>
                <Link to="/trainer-dashboard" className="trainer-sidebar-brand" onClick={closeMenu}>
                    <img src="/logo.png" alt="ProgZ" className="brand-logo" />
                    <span className="brand-text">ProgZ</span>
                </Link>

                <div className="trainer-sidebar-user">
                    <div className="trainer-sidebar-avatar">
                        {data?.trainer?.profileImage ? (
                            <img src={data.trainer.profileImage} alt="" />
                        ) : (
                            trainerInitial
                        )}
                    </div>
                    <div className="trainer-sidebar-user-copy">
                        <strong>{trainerName}</strong>
                        <span>Trainer</span>
                    </div>
                </div>

                <nav className="trainer-sidebar-nav" aria-label="Trainer">
                    <p className="trainer-sidebar-label">Workspace</p>
                    {links.map((link) => (
                        <NavLink
                            key={link.to}
                            to={link.to}
                            end={link.end}
                            className={({ isActive }) => `trainer-sidebar-link${isActive ? ' active' : ''}`}
                            onClick={closeMenu}
                        >
                            <i className={`bi ${link.icon}`} aria-hidden="true"></i>
                            <span>{link.name}</span>
                        </NavLink>
                    ))}
                </nav>

                <div className="trainer-sidebar-footer">
                    <button
                        type="button"
                        className={`trainer-sidebar-link ${isProfileActive ? 'active' : ''}`}
                        onClick={handleGoProfile}
                    >
                        <i className="bi bi-person-circle" aria-hidden="true"></i>
                        <span>My Profile</span>
                    </button>
                    <a className="trainer-sidebar-link" href="/user-manual/">
                        <i className="bi bi-question-circle" aria-hidden="true"></i>
                        <span>Help</span>
                    </a>
                    <button type="button" className="trainer-sidebar-link trainer-sidebar-link--logout" onClick={handleLogout}>
                        <i className="bi bi-box-arrow-right" aria-hidden="true"></i>
                        <span>Log Out</span>
                    </button>
                </div>
            </aside>

            {isMenuOpen && (
                <div className="trainer-nav-overlay" onClick={() => setIsMenuOpen(false)} />
            )}

            <header className="trainer-topbar">
                <div className="trainer-topbar-left">
                    <button
                        type="button"
                        className={`trainer-menu-toggle ${isMenuOpen ? 'active' : ''}`}
                        onClick={() => {
                            setIsMenuOpen(!isMenuOpen);
                            setIsProfileOpen(false);
                        }}
                        aria-label="Toggle navigation"
                    >
                        <span className="bar"></span>
                        <span className="bar"></span>
                        <span className="bar"></span>
                    </button>
                    <div className="trainer-topbar-title">
                        <h1>{pageMeta.title}</h1>
                        <p>{pageMeta.hint}</p>
                    </div>
                </div>

                <div className="trainer-topbar-right">
                    <div className="trainer-search" ref={searchRef}>
                        <i className="bi bi-search" aria-hidden="true"></i>
                        <input
                            type="search"
                            value={search}
                            placeholder="Search batches, courses, pages"
                            onChange={(event) => {
                                setSearch(event.target.value);
                                setSearchOpen(true);
                            }}
                            onFocus={() => setSearchOpen(true)}
                            aria-label="Search trainer workspace"
                        />
                        {searchOpen && search.trim() ? (
                            <div className="trainer-search-results" role="listbox">
                                {searchResults.length === 0 ? (
                                    <p className="trainer-search-empty">No matches</p>
                                ) : (
                                    searchResults.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            className="trainer-search-item"
                                            onClick={() => goToResult(item.to)}
                                        >
                                            <strong>{item.label}</strong>
                                            <span>{item.hint}</span>
                                        </button>
                                    ))
                                )}
                            </div>
                        ) : null}
                    </div>

                    <NotificationBell settingsHref="/trainer-dashboard/profile?section=alerts" />

                    <div className="trainer-profile-dropdown-wrapper" ref={dropdownRef}>
                        <button
                            type="button"
                            className={`trainer-profile-icon-btn ${isProfileOpen ? 'open' : ''} ${isProfileActive ? 'active' : ''}`}
                            onClick={() => {
                                setIsProfileOpen((prev) => !prev);
                                setIsMenuOpen(false);
                            }}
                            aria-expanded={isProfileOpen}
                            aria-haspopup="menu"
                            aria-label="Profile and account menu"
                            title="Profile & Account"
                        >
                            {data?.trainer?.profileImage ? (
                                <img src={data.trainer.profileImage} alt="" />
                            ) : (
                                <span>{trainerInitial}</span>
                            )}
                        </button>

                        {isProfileOpen && (
                            <div className="trainer-profile-menu-dropdown" role="menu">
                                <div className="trainer-dropdown-header">
                                    <div className="trainer-dropdown-avatar">
                                        {data?.trainer?.profileImage ? (
                                            <img src={data.trainer.profileImage} alt={data.trainer.name} />
                                        ) : (
                                            <span>{trainerInitial}</span>
                                        )}
                                        <span className="trainer-status-dot"></span>
                                    </div>
                                    <div className="trainer-dropdown-user-info">
                                        <span className="trainer-dropdown-name">{trainerName}</span>
                                        {data?.trainer?.email && (
                                            <span className="trainer-dropdown-email">{data.trainer.email}</span>
                                        )}
                                        <span className="trainer-dropdown-role-badge">Trainer</span>
                                    </div>
                                </div>

                                <div className="trainer-dropdown-divider" />

                                <div className="trainer-dropdown-items">
                                    <button
                                        type="button"
                                        className={`trainer-dropdown-item ${isProfileActive ? 'active' : ''}`}
                                        role="menuitem"
                                        onClick={handleGoProfile}
                                    >
                                        <i className="bi bi-person-circle"></i>
                                        <span>My Profile</span>
                                    </button>

                                    <button
                                        type="button"
                                        className="trainer-dropdown-item logout"
                                        role="menuitem"
                                        onClick={handleLogout}
                                    >
                                        <i className="bi bi-box-arrow-right"></i>
                                        <span>Log Out</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </header>
        </>
    );
};

export default Navbar;
