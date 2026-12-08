from datetime import timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError
from app.models import (
    Task,
    TaskStatus,
    User,
)
from app.models.weekly_goal import WeeklyGoalScope, WeeklyGoalType
from app.services.learning_paths import create_learning_path, create_stage
from app.services.tasks import delete_task
from app.services.weekly_goals import (
    calculate_goal_progress,
    create_weekly_goal,
    delete_weekly_goal,
    update_weekly_goal,
)


async def test_weekly_goal_uniqueness_and_task_progress(
    db_session: AsyncSession,
) -> None:
    """Cap task progress and reject duplicate week/type/scope goals."""
    user = User(clerk_subject="user_a")
    db_session.add(user)
    await db_session.commit()

    path = await create_learning_path(db_session, "user_a", "Python")
    stage = await create_stage(db_session, path, "Basics")
    task = Task(
        learning_path_id=path.id,
        stage_id=stage.id,
        user_id="user_a",
        title="Variables",
        position=0,
        status=TaskStatus.COMPLETED,
    )
    db_session.add(task)
    await db_session.commit()

    goal = await create_weekly_goal(
        db_session,
        user,
        WeeklyGoalType.COMPLETED_TASKS,
        WeeklyGoalScope.LEARNING_PATH,
        path.id,
        1,
    )

    progress, target, percentage = await calculate_goal_progress(
        db_session,
        user,
        goal,
    )
    assert progress == 1
    assert target == 1
    assert percentage == 100

    try:
        await create_weekly_goal(
            db_session,
            user,
            WeeklyGoalType.COMPLETED_TASKS,
            WeeklyGoalScope.LEARNING_PATH,
            path.id,
            2,
        )
        assert False, "Duplicate weekly goal should raise ApiError"

    except ApiError as error:
        assert error.status_code == 409


async def test_path_task_goal_target_tracks_tasks_added_and_deleted(
    db_session: AsyncSession,
) -> None:
    """Keep path-task progress over the current task total, not a fixed target."""
    user = User(clerk_subject="user_a")
    db_session.add(user)
    await db_session.commit()

    path = await create_learning_path(db_session, "user_a", "Python")
    stage = await create_stage(db_session, path, "Basics")
    other_path = await create_learning_path(db_session, "user_a", "Other")
    other_stage = await create_stage(db_session, other_path, "Basics")
    path_tasks = [
        Task(
        learning_path_id=path.id,
        stage_id=stage.id,
        user_id="user_a",
        title=f"Path task {index}",
        position=index,
        status=(
            TaskStatus.COMPLETED if index < 2 else TaskStatus.IN_PROGRESS
        ),
        )
        for index in range(4)
    ]
    other_tasks = [
        Task(
        learning_path_id=other_path.id,
        stage_id=other_stage.id,
        user_id="user_a",
        title=f"Other task {index}",
        position=index,
        status=TaskStatus.COMPLETED,
        )
        for index in range(16)
    ]
    db_session.add_all([*path_tasks, *other_tasks])
    await db_session.commit()

    goal = await create_weekly_goal(
        db_session,
        user,
        WeeklyGoalType.COMPLETED_TASKS,
        WeeklyGoalScope.LEARNING_PATH,
        path.id,
        20,
    )
    progress, target, percentage = await calculate_goal_progress(
        db_session,
        user,
        goal,
    )
    assert (progress, target, percentage) == (2, 4, 50)

    await delete_task(db_session, path_tasks[-1])

    progress, target, percentage = await calculate_goal_progress(
        db_session,
        user,
        goal,
    )
    assert (progress, target, percentage) == (2, 3, 66.67)


async def test_weekly_goal_edit_is_current_week_only(
    db_session: AsyncSession,
) -> None:
    """Reject editing a goal outside the current week."""
    user = User(clerk_subject="user_a")
    db_session.add(user)
    await db_session.commit()

    goal = await create_weekly_goal(
        db_session,
        user,
        WeeklyGoalType.LEARNING_HOURS,
        WeeklyGoalScope.OVERALL,
        None,
        5,
    )
    goal.week_start = goal.week_start - timedelta(days=7)
    await db_session.commit()

    try:
        await update_weekly_goal(db_session, user, goal, 10)
        assert False, "Past-week goal edit should raise ApiError"
        
    except ApiError as error:
        assert error.status_code == 409


async def test_learning_hour_goal_limit_applies_to_create_and_edit(
    db_session: AsyncSession,
) -> None:
    """Allow a 168-hour target and reject larger learning-hour targets."""
    user = User(clerk_subject="user_a")
    db_session.add(user)
    await db_session.commit()

    goal = await create_weekly_goal(
        db_session,
        user,
        WeeklyGoalType.LEARNING_HOURS,
        WeeklyGoalScope.OVERALL,
        None,
        168,
    )
    assert goal.target == 168

    try:
        await create_weekly_goal(
            db_session,
            user,
            WeeklyGoalType.LEARNING_HOURS,
            WeeklyGoalScope.OVERALL,
            None,
            168.01,
        )
        assert False, "A learning-hour target above 168 should be rejected"
    except ApiError as error:
        assert error.status_code == 422

    try:
        await update_weekly_goal(db_session, user, goal, 168.01)
        assert False, "An edited learning-hour target above 168 should be rejected"
    except ApiError as error:
        assert error.status_code == 422

    assert goal.target == 168


async def test_path_completed_task_goal_requires_existing_tasks(
    db_session: AsyncSession,
) -> None:
    """Reject path-specific completed-task goals when a path has no tasks."""
    user = User(clerk_subject="user_a")
    db_session.add(user)
    await db_session.commit()
    path = await create_learning_path(db_session, "user_a", "Empty path")

    try:
        await create_weekly_goal(
            db_session,
            user,
            WeeklyGoalType.COMPLETED_TASKS,
            WeeklyGoalScope.LEARNING_PATH,
            path.id,
            1,
        )
        assert False, "A goal for an empty path should raise ApiError"

    except ApiError as error:
        assert error.status_code == 422


async def test_weekly_goal_delete_is_current_week_only(
    db_session: AsyncSession,
) -> None:
    """Reject deleting a goal outside the current week."""
    user = User(clerk_subject="user_a")
    db_session.add(user)
    await db_session.commit()

    goal = await create_weekly_goal(
        db_session,
        user,
        WeeklyGoalType.LEARNING_HOURS,
        WeeklyGoalScope.OVERALL,
        None,
        5,
    )
    goal.week_start = goal.week_start - timedelta(days=7)
    await db_session.commit()

    try:
        await delete_weekly_goal(db_session, user, goal)
        assert False, "Past-week goal deletion should raise ApiError"

    except ApiError as error:
        assert error.status_code == 409
