"""Running a query kept in a `.sql` file, the one place the processor calls `spark.sql`."""

import re
from pathlib import Path

from pyspark.sql import DataFrame, SparkSession


def run_sql_file(
    session: SparkSession,
    caller_file: str,
    name: str,
    args: dict[str, object],
    **frames: DataFrame,
) -> DataFrame:
    """The query in the file `name` beside `caller_file`; `name` is a file name, not a path.

    A value reaches the query only as a named parameter (`:header` for `args["header"]`) and a
    DataFrame only as a keyword (`{kept}` for `kept=`), so neither is formatted into the query
    text by the caller. With a DataFrame given, Spark reads that text as a format string: a
    literal brace in the file, a comment included, is doubled.
    """
    query = Path(caller_file).with_name(name).read_text(encoding="utf-8")
    return session.sql(query, args=args, **frames)


def run_sql_script(session: SparkSession, caller_file: str, name: str) -> None:
    """Run each statement of the file `name` beside `caller_file`, in order.

    `spark.sql` takes one statement at a time. A statement ends with a semicolon at the end of a
    line, so no other line, a comment included, may end with one.
    """
    script = Path(caller_file).with_name(name).read_text(encoding="utf-8")
    for statement in re.split(r";[ \t]*$", script, flags=re.MULTILINE):
        if statement.strip():
            session.sql(statement)
