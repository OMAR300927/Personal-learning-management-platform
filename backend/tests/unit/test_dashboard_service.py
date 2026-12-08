from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import LearningTimeEntry, Task, TaskStatus, User
from app.models.weekly_goal import WeeklyGoalScope, WeeklyGoalType
from app.services.dashboard import get_dashboard
from app.services.learning_paths import create_learning_path, create_stage
from app.services.weekly_goals import create_weekly_goal


async def test_dashboard_empty_and_current_periods(db_session: AsyncSession) -> None:
    """Return zeroed metrics and N/A path completion for empty data."""
    user = User(clerk_subject="user_a", timezone="UTC")
    db_session.add(user)
    await db_session.commit()

    result = await get_dashboard(db_session, user)

    assert result["completed_tasks"] == 0
    assert result["incomplete_tasks"] == 0
    assert result["paths"] == []
    assert result["week"]["total_learning_hours"] == 0 
    assert result["month"]["total_learning_hours"] == 0
    assert result["all_time_learning_hours"] == 0


async def test_dashboard_aggregates_hours_paths_and_task_counts(
    db_session: AsyncSession,
) -> None:
    """Aggregate learning hours, path completion, and task counts."""
    user = User(clerk_subject="user_a", timezone="UTC")
    db_session.add(user)
    await db_session.commit()

    path = await create_learning_path(db_session, "user_a", "Python")
    stage = await create_stage(db_session, path, "Basics")
    task_completed = Task(
        learning_path_id=path.id,
        stage_id=stage.id,
        user_id="user_a",
        title="Variables",
        position=0,
        status=TaskStatus.COMPLETED,
    )
    
    task_incomplete = Task(
        learning_path_id=path.id,
        stage_id=stage.id,
        user_id="user_a",
        title="Functions",
        position=1,
        status=TaskStatus.IN_PROGRESS,
    )
    db_session.add_all([task_completed, task_incomplete])
    db_session.add_all(
        [
            LearningTimeEntry(
                user_id="user_a",
                learning_path_id=path.id,
                hours=2.5,
                occurred_at=datetime.now(timezone.utc),
                finalized=False,
            ),
            LearningTimeEntry(
                user_id="user_a",
                learning_path_id=path.id,
                hours=4.25,
                occurred_at=datetime(2020, 1, 1, tzinfo=timezone.utc),
                finalized=True,
            ),
        ]
    )
    await db_session.commit()

    result = await get_dashboard(db_session, user)

    assert result["week"]["total_learning_hours"] == 2.5
    assert result["month"]["total_learning_hours"] == 2.5
    assert result["all_time_learning_hours"] == 6.75
    assert result["completed_tasks"] == 1
    assert result["incomplete_tasks"] == 1
    assert result["paths"][0]["completion_percentage"] == 50


async def test_dashboard_path_task_goal_counts_only_tasks_in_its_path(
    db_session: AsyncSession,
) -> None:
    """Keep path-scoped completed-task progress separate from other paths."""
    user = User(clerk_subject="user_a", timezone="UTC")
    db_session.add(user)
    await db_session.commit()

    learning_path = await create_learning_path(
        db_session,
        "user_a",
        "Target path",
    )
    learning_stage = await create_stage(db_session, learning_path, "Tasks")
    other_path = await create_learning_path(db_session, "user_a", "Other path")
    other_stage = await create_stage(db_session, other_path, "Tasks")
    db_session.add_all(
        [
            *[
                Task(
                    learning_path_id=learning_path.id,
                    stage_id=learning_stage.id,
                    user_id="user_a",
                    title=f"Target task {index}",
                    position=index,
                    status=TaskStatus.COMPLETED,
                )
                for index in range(4)
            ],
            *[
                Task(
                    learning_path_id=other_path.id,
                    stage_id=other_stage.id,
                    user_id="user_a",
                    title=f"Other task {index}",
                    position=index,
                    status=TaskStatus.COMPLETED,
                )
                for index in range(16)
            ],
        ]
    )
    await db_session.commit()
    goal = await create_weekly_goal(
        db_session,
        user,
        WeeklyGoalType.COMPLETED_TASKS,
        WeeklyGoalScope.LEARNING_PATH,
        learning_path.id,
        20,
    )

    dashboard = await get_dashboard(db_session, user)
    path_goal = next(item for item in dashboard["goals"] if item["id"] == goal.id)

    assert path_goal["progress"] == 4
    assert path_goal["target"] == 4
    assert path_goal["progress_percentage"] == 100
