"""Integration test executing the full 10-step hackathon demo workflow."""

import httpx
from scripts.run_demo import run_demo_workflow


async def test_full_10_step_hackathon_demo(client: httpx.AsyncClient) -> None:
    await run_demo_workflow(client)
