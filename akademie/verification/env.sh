# Isolated Akademie instance used by the verification suite.
export AKADEMIE_PORT=4100 APP_PORT=3200 SIGN_PORT=3201
export PROGRESS_DIR=.data/akv/progress TESTS_DIR=.data/akv/tests
export BARKLEYS_DB=.data/akv/main.db BARKLEYS_VERIFY_DB=.data/akv/verify.db
export NO_OPEN=1 AKADEMIE_FAKE_SYSTEM=akademie/verification/fake-system.json
