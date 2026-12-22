import pytest

from backend import config
from backend.config import SettingsError, load_settings

ALL = {
    "DATABASE_URL": "postgresql://db.example/accountable",
    "SUPABASE_URL": "https://abc.supabase.co/",
    "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_x",
}


def _no_env_file(tmp_path):
    return tmp_path / "missing.env"


def test_start_without_settings_names_all_three(tmp_path):
    with pytest.raises(SettingsError) as error:
        load_settings({}, _no_env_file(tmp_path))
    for name in ALL:
        assert name in str(error.value)


def test_start_with_one_missing_names_only_that_one(tmp_path):
    env = {k: v for k, v in ALL.items() if k != "SUPABASE_URL"}
    with pytest.raises(SettingsError) as error:
        load_settings(env, _no_env_file(tmp_path))
    assert "SUPABASE_URL" in str(error.value)
    assert "DATABASE_URL" not in str(error.value)
    assert "SUPABASE_PUBLISHABLE_KEY" not in str(error.value)


def test_all_settings_are_read(tmp_path):
    settings = load_settings(ALL, _no_env_file(tmp_path))
    assert settings.database_url == ALL["DATABASE_URL"]
    assert settings.supabase_url == "https://abc.supabase.co"
    assert settings.supabase_publishable_key == "sb_publishable_x"


def test_nothing_is_required_with_accountable_db(tmp_path):
    settings = load_settings({"ACCOUNTABLE_DB": str(tmp_path / "t.db")}, _no_env_file(tmp_path))
    assert settings.supabase_url is None
    assert settings.database_url is None


def test_env_file_is_read_on_a_real_start(tmp_path):
    env_file = tmp_path / ".env"
    env_file.write_text(
        "# comment\n\nDATABASE_URL=postgresql://db.example/x\nexport SUPABASE_URL='https://abc.supabase.co'\n"
        'SUPABASE_PUBLISHABLE_KEY="sb_publishable_x"\n'
    )
    settings = load_settings({}, env_file)
    assert settings.database_url == "postgresql://db.example/x"
    assert settings.supabase_url == "https://abc.supabase.co"
    assert settings.supabase_publishable_key == "sb_publishable_x"


def test_the_environment_wins_over_the_env_file(tmp_path):
    env_file = tmp_path / ".env"
    env_file.write_text("SUPABASE_URL=https://file.supabase.co\n")
    settings = load_settings({**ALL, "SUPABASE_URL": "https://env.supabase.co"}, env_file)
    assert settings.supabase_url == "https://env.supabase.co"


def test_env_file_is_never_read_when_tests_run(tmp_path):
    env_file = tmp_path / ".env"
    env_file.write_text("\n".join(f"{k}={v}" for k, v in ALL.items()))
    settings = load_settings({"ACCOUNTABLE_DB": str(tmp_path / "t.db")}, env_file)
    assert settings.supabase_url is None
    assert settings.database_url is None


def test_allowed_hosts_adds_one_host(tmp_path):
    settings = load_settings({**ALL, "ALLOWED_HOSTS": "Accountable.onrender.com"}, _no_env_file(tmp_path))
    assert settings.allowed_host == "accountable.onrender.com"


def test_allowed_hosts_unset_or_empty_means_local_only(tmp_path):
    assert load_settings(ALL, _no_env_file(tmp_path)).allowed_host is None
    assert load_settings({**ALL, "ALLOWED_HOSTS": ""}, _no_env_file(tmp_path)).allowed_host is None


@pytest.mark.parametrize(
    "value", ["*", "*.onrender.com", "a.com,b.com", "a b", "https://a.com", "a.com:8000", ".a.com"]
)
def test_allowed_hosts_refuses_anything_but_one_hostname(tmp_path, value):
    with pytest.raises(SettingsError):
        load_settings({**ALL, "ALLOWED_HOSTS": value}, _no_env_file(tmp_path))


def test_test_auth_needs_the_flag_and_a_sqlite_file(monkeypatch, tmp_path):
    monkeypatch.delenv("ACCOUNTABLE_TEST_AUTH", raising=False)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "t.db"))
    assert not config.test_auth_enabled()
    monkeypatch.setenv("ACCOUNTABLE_TEST_AUTH", "1")
    assert config.test_auth_enabled()
    monkeypatch.setenv("DATABASE_URL", "postgresql://db.example/x")
    assert not config.test_auth_enabled()
    monkeypatch.delenv("DATABASE_URL")
    monkeypatch.delenv("ACCOUNTABLE_DB")
    assert not config.test_auth_enabled()
