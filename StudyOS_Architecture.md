# StudyOS - Comprehensive Architecture & Workflow Documentation

Welcome to the complete technical documentation for **StudyOS**. This file outlines everything about how the application works, its core features, database schema, data flow, and frontend architecture.

## 1. High-Level Overview & Tech Stack
StudyOS is an academic productivity and study management application. It helps students track syllabuses, manage study time (via Pomodoro), pace their exam preparation, and explicitly monitor their mastery over specific subjects and topics.

**Tech Stack:**
*   **Frontend Framework:** Next.js 15 (App Router) + React 19
*   **Styling:** Tailwind CSS v4 (using `cn` utility from `clsx` and `tailwind-merge`)
*   **UI Components:** shadcn/ui + Lucide React icons
*   **Database & Auth:** Supabase (PostgreSQL + Supabase Auth)
*   **Charts:** Recharts for data visualization
*   **Backend Logic:** Handled entirely via Next.js Server Actions (No separate backend service like Express or Python, though AI parsing can optionally be offloaded later).

---

## 2. Database Schema (Supabase)
The database is built on PostgreSQL with Row Level Security (RLS) ensuring users can only access their own data.

1.  **`profiles`**: Stores user metadata (`full_name`, `institution`, `target_year`, `weekly_goal_hours`). Automatically linked to `auth.users`.
2.  **`subjects`**: Represents a specific course or subject. Includes fields like `code`, `color`, `icon`, `target_score`, and `subject_type` (theory/lab).
3.  **`units`**: Logical groupings within a subject (e.g., "Unit 1: Linear Algebra").
4.  **`topics`**: The granular items to study within a unit. Contains fields for tracking:
    *   `status`: 'pending', 'in_progress', 'completed'
    *   `confidence_score`: 0 to 10
    *   `revision_count`, `time_spent_mins`, `last_studied`, `next_revision`
5.  **`topic_progress`**: A junction/tracking table specifically for monitoring a user's progress on a given topic (features explicit `mastery_level`: 'weak', 'normal', 'mastered').
6.  **`study_sessions`**: Logs every study sprint. Tracks `duration_mins`, `session_type` ('study', 'pomodoro', etc.), and linking to specific subjects/topics.
7.  **`exams`**: Tracks upcoming exams (`exam_date`, `duration_hrs`, `target_score`) for pacing calculations.
8.  **`todos`**: Simple checklist items for the "Plan My Day" feature.

*(Note: There are also helpful PostgreSQL Views like `subject_stats` and `overdue_topics` to speed up dashboard rendering).*

---

## 3. Core Workflows & Data Flow

### Authentication & Onboarding
*   **Login/Signup (`app/(auth)`)**: Uses Supabase Auth. The signup flow uses a 6-digit OTP sent via email (no magic links). 
*   **Forgot Password**: Also utilizes the 6-digit OTP approach via `supabase.auth.resetPasswordForEmail()` and `verifyOtp(type: 'recovery')`.
*   **Onboarding (`app/(auth)/onboarding`)**: Once a user registers, they go through a 4-step wizard:
    1.  Profile setup (Name, Institution, Target Year).
    2.  Selecting Subjects (from global predefined options).
    3.  Setting a Weekly Study Goal (slider).
    4.  *(Optional)* Uploading a Syllabus photo for AI extraction.

### The Dashboard (`app/(dashboard)/dashboard/page.tsx`)
The heart of the app. Data is fetched server-side via `getDashboardData()` in `lib/actions/data.ts`. The dashboard consists of:
1.  **4-Card Metrics Grid**:
    *   *Syllabus Progress*: Calculated dynamically by dividing completed topics by total topics across all subjects.
    *   *Study Time (Week)*: Sums the `duration_mins` from `study_sessions` over the last 7 days.
    *   *Topics Completed*: Total count of topics marked 'completed'.
    *   *Upcoming Exams*: Count of upcoming exams.
2.  **Focus Zone (Next Recommended Session)**: A smart pacing algorithm calculates which subject the user should study next based on 4 factors:
    *   Exam Proximity (Urgency)
    *   Neglect (Days since last studied)
    *   Weakness (Number of weak topics flagged)
    *   Overall Progress Balancing
3.  **Plan My Day (`<TodoList />`)**: A to-do checklist. Includes an AI feature where the app can generate smart tasks based on the user's subjects.
4.  **Exam Countdown Widget**: Shows a dynamic pacing requirement (e.g., "2.5 topics / day") to finish a subject's syllabus before the exam date.
5.  **Mastery Summary**: A quick diagnostic view showing how many subjects/topics are flagged as 'weak' vs 'mastered'.
6.  **Activity Feed**: A chronological list of recent `study_sessions`.

### Subject & Topic Management (`app/(dashboard)/subjects`)
*   Users can view the syllabus structure (Units -> Topics).
*   Users click on a topic to open the `<TopicList />` component, which allows them to update their checklist (Notes, Revision, Completion) and set a Confidence Score (1-10).

### Pomodoro & Study Logging (`app/(dashboard)/pomodoro`)
*   The `<PomodoroStudio />` component provides a standard 25/5 timer.
*   When a timer completes, it triggers `logStudySession()` via Server Actions, which writes a record to the `study_sessions` table. This immediately updates the "Study Time" charts on the dashboard and analytics pages.

### Mastery Hub (`app/(dashboard)/mastery`)
*   A dedicated section focusing on Spaced Repetition and Confidence.
*   Topics are categorized into **Weak** (Score < 4), **Normal** (Score 4-7), and **Mastered** (Score 8-10).
*   Users can manually override the mastery level of a whole subject or specific topic. This updates the `topic_progress` table and influences the "Next Recommended Session" algorithm on the dashboard.

---

## 4. Frontend Architecture & Rules
*   **Server Components by Default:** Pages (like `dashboard/page.tsx`) are Server Components. They fetch data directly from Supabase via `lib/actions/data.ts` and pass the data down to Client Components.
*   **Client Components (`'use client'`):** Used only for interactive elements (like the Pomodoro timer, Todo checkboxes, Exam Modals, and Charts).
*   **State Management:** Local React State (`useState`) for UI toggles, and Server State (Supabase) for persistent data. We use `revalidatePath()` in Server Actions to instantly update the UI after a database mutation.
*   **Styling Consistency:** The app enforces a premium, dark-mode aesthetic with CSS variables defined in `globals.css` (e.g., `bg-background`, `text-foreground`, `gradient-primary`). Animations use Tailwind classes like `animate-fade-in-up` and `animate-float`.

## 5. Potential Future Integrations (AI)
Currently, AI interactions (like Syllabus extraction or AI-generated To-Dos) can be handled within Next.js using the Vercel AI SDK pointing to OpenAI/Gemini. 
If university syllabus PDFs become too complex for standard Next.js processing, the architecture is designed so a separate **Python FastAPI Microservice** can be safely attached to handle heavy OCR/Document extraction without breaking the core Next.js application logic.
