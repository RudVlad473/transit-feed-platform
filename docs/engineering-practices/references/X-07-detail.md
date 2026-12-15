# X-07 shared-test-setup-lives-once

## Finding the duplicate before adding the setup

For each fixture, helper or container setup a diff adds, run both searches over every service's test folders, with an explicit path:

```sh
rg -n "def <name>|<name>\(" services/*/src services/*/tests
rg -n "<distinctive literal of the body: an image digest, an env var, a port>" services
```

Then decide, in order:

| # | Question | Action |
| --- | --- | --- |
| 1 | Is there a match with the same body? | Move one to the shared unit; both import it |
| 2 | A match that differs only in its data? | One parametrised fixture or helper |
| 3 | A match with the same job but a different domain (a `HealthState` that tracks delivery against one that tracks query progress)? | Keep both; extract only the part that is the same in fact, such as a clock |
| 4 | No match, and no second user yet? | Keep it where it is; extract when the second user appears |

Naming: the shared unit is named for the concept (`kafka_container`, `stepped_clock`), never `utils`, `helpers` or `common` (`EP-12`).

## Python: a pytest fixture in a shared package

A real duplicate: `kafka_bootstrap` is written twice. The shared form, shortened:

```python
# shared test package: kafka_container.py
@pytest.fixture(scope="module")
def kafka_bootstrap(container_network: Network) -> Iterator[str]: ...


# each service's conftest.py
pytest_plugins = ["transit_testing.kafka_container"]
```

A test lists `kafka_bootstrap` as a parameter and so shows what it depends on.

## Java: a JUnit 5 `Extension`

A base class is allowed only for a lifecycle every class in the folder needs (one container for the whole run). Data a case needs comes from an extension or a creation method it calls. (illustrative)

```java
@ExtendWith(SeededBoardExtension.class)
class BoardServiceTest {
    @Test
    void renamesABoard(SeededBoard board) { /* arrange, act, assert */ }
}
```

Not this: an abstract base whose `@BeforeEach` builds users, boards, columns, tasks and subtasks for every subclass, so a case that needs one user pays for all of them.

## TypeScript: a named module

A fixture used by two test files goes in a module named for what it builds, beside the code it fixes (`vehicle-position.fixture.ts`), and the tests import it. (illustrative)
