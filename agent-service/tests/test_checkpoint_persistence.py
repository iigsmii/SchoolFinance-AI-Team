import sqlite3
import tempfile
import unittest
from pathlib import Path
from typing import TypedDict

from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph


class CounterState(TypedDict, total=False):
    count: int


def make_graph(checkpointer):
    builder = StateGraph(CounterState)
    builder.add_node("increment", lambda state: {"count": state.get("count", 0) + 1})
    builder.add_edge(START, "increment")
    builder.add_edge("increment", END)
    return builder.compile(checkpointer=checkpointer)


class CheckpointPersistenceTests(unittest.TestCase):
    def test_thread_state_survives_database_reopen(self):
        with tempfile.TemporaryDirectory() as folder:
            db_path = str(Path(folder) / "checkpoints.sqlite")
            config = {"configurable": {"thread_id": "persistent-test-thread"}}

            first_connection = sqlite3.connect(db_path, check_same_thread=False)
            first_saver = SqliteSaver(first_connection)
            first_saver.setup()
            first_graph = make_graph(first_saver)
            first_graph.invoke({"count": 0}, config)
            self.assertEqual(first_graph.get_state(config).values["count"], 1)
            first_connection.close()

            second_connection = sqlite3.connect(db_path, check_same_thread=False)
            second_saver = SqliteSaver(second_connection)
            second_saver.setup()
            second_graph = make_graph(second_saver)
            self.assertEqual(second_graph.get_state(config).values["count"], 1)
            second_graph.invoke({}, config)
            self.assertEqual(second_graph.get_state(config).values["count"], 2)
            second_connection.close()


if __name__ == "__main__":
    unittest.main()
