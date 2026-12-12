"""Command-line tools for administrators (Day 12).

    flask --app run create-admin alice          asks for the password twice (hidden while typing)
    flask --app run create-admin alice --from-env
        reads the password from WILDTRACK_ADMIN_PASSWORD instead (for servers without a keyboard)

Running it again for an existing username sets a new password and signs that admin out everywhere.
"""
import os
import re

import click
from flask.cli import with_appcontext

from app.services.auth_service import USERNAME_PATTERN, create_or_reset_admin, find_admin, password_problem

PASSWORD_ENV = "WILDTRACK_ADMIN_PASSWORD"


@click.command("create-admin")
@click.argument("username")
@click.option("--from-env", is_flag=True, help=f"Read the password from the {PASSWORD_ENV} environment variable.")
@with_appcontext
def create_admin_command(username: str, from_env: bool) -> None:
    username = username.strip().lower()
    if not re.match(USERNAME_PATTERN, username):
        raise click.BadParameter("3-40 characters: lowercase letters, numbers, '.', '_' or '-'.",
                                 param_hint="USERNAME")

    if from_env:
        password = os.environ.get(PASSWORD_ENV, "")
        if not password:
            raise click.ClickException(f"{PASSWORD_ENV} is not set.")
    else:
        if find_admin(username):
            click.confirm(f"Admin '{username}' already exists. Set a new password?", abort=True)
        # Typed, not passed as an argument, so the password never ends up in your shell history
        password = click.prompt("Password", hide_input=True, confirmation_prompt=True)

    problem = password_problem(password)
    if problem:
        raise click.ClickException(f"Password too weak. {problem}")

    _, created = create_or_reset_admin(username, password)
    click.echo(f"Created admin '{username}'." if created else
               f"Password changed for '{username}'. Their existing sessions are signed out.")