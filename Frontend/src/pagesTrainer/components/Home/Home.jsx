import React from 'react';
import './Home.css';

const greetingForHour = (hour) => {
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
};

const Home = ({ trainer, stats, data, onNavigateToCreateCourse, onNavigateToMyCourses }) => {
    const trainerFirstName = trainer?.name ? trainer.name.split(' ')[0] : 'Trainer';
    const greeting = greetingForHour(new Date().getHours());
    const upcomingCount = Array.isArray(data?.upcomingClasses) ? data.upcomingClasses.length : 0;

    return (
        <section className="trainer-home trainer-dash-hero">
            <div className="container trainer-dash-hero-inner">
                <div className="trainer-dash-hero-copy">
                    <p className="trainer-dash-kicker">Trainer workspace</p>
                    <h1>
                        {greeting}, {trainerFirstName}
                    </h1>
                    <p className="trainer-dash-lead">
                        Lead your batches, run live classes, and keep every student moving through the curriculum.
                    </p>
                    <div className="trainer-dash-actions">
                        <button type="button" className="trainer-dash-btn trainer-dash-btn--primary" onClick={onNavigateToCreateCourse}>
                            <i className="bi bi-plus-lg" aria-hidden="true"></i>
                            Create New Course
                        </button>
                        <button type="button" className="trainer-dash-btn trainer-dash-btn--ghost" onClick={onNavigateToMyCourses}>
                            <i className="bi bi-book" aria-hidden="true"></i>
                            My Courses
                        </button>
                    </div>
                </div>

                <div className="trainer-dash-stats" aria-label="Trainer totals">
                    <article>
                        <span className="trainer-dash-stat-icon"><i className="bi bi-people-fill" aria-hidden="true"></i></span>
                        <div>
                            <strong>{stats?.totalStudents ?? 0}</strong>
                            <em>Total Students</em>
                        </div>
                    </article>
                    <article>
                        <span className="trainer-dash-stat-icon"><i className="bi bi-collection-fill" aria-hidden="true"></i></span>
                        <div>
                            <strong>{stats?.activeBatches ?? 0}</strong>
                            <em>Active Batches</em>
                        </div>
                    </article>
                    <article>
                        <span className="trainer-dash-stat-icon"><i className="bi bi-check2-circle" aria-hidden="true"></i></span>
                        <div>
                            <strong>{stats?.completedBatches ?? 0}</strong>
                            <em>Completed Batches</em>
                        </div>
                    </article>
                    <article>
                        <span className="trainer-dash-stat-icon"><i className="bi bi-camera-video-fill" aria-hidden="true"></i></span>
                        <div>
                            <strong>{upcomingCount}</strong>
                            <em>Upcoming classes</em>
                        </div>
                    </article>
                </div>
            </div>
        </section>
    );
};

export default Home;
