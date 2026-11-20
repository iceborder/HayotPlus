from django.db import migrations


def install(apps, schema_editor):
    vendor = schema_editor.connection.vendor
    if vendor == "postgresql":
        schema_editor.execute("""
            CREATE FUNCTION access_prevent_audit_change() RETURNS trigger
            LANGUAGE plpgsql AS $$
            BEGIN
                RAISE EXCEPTION 'Audit events are append-only';
            END;
            $$;
        """)
        schema_editor.execute("""
            CREATE TRIGGER access_audit_no_change BEFORE UPDATE OR DELETE OR TRUNCATE
            ON access_auditevent FOR EACH STATEMENT EXECUTE FUNCTION access_prevent_audit_change()
        """)
    elif vendor == "sqlite":
        for action in ("update", "delete"):
            schema_editor.execute(f"""
                CREATE TRIGGER access_audit_no_{action} BEFORE {action} ON access_auditevent
                BEGIN SELECT RAISE(ABORT, 'Audit events are append-only'); END
            """)
        # REPLACE may delete a conflicting row without running DELETE triggers.
        schema_editor.execute("""
            CREATE TRIGGER access_audit_no_replace BEFORE INSERT ON access_auditevent
            WHEN EXISTS (SELECT 1 FROM access_auditevent WHERE id = NEW.id)
            BEGIN SELECT RAISE(ABORT, 'Audit events are append-only'); END
        """)
    else:
        raise RuntimeError("The audit table requires a supported database trigger.")


def uninstall(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute("DROP TRIGGER access_audit_no_change ON access_auditevent")
        schema_editor.execute("DROP FUNCTION access_prevent_audit_change()")
    else:
        for action in ("replace", "update", "delete"):
            schema_editor.execute(f"DROP TRIGGER access_audit_no_{action}")


class Migration(migrations.Migration):
    dependencies = [("access", "0001_initial")]
    operations = [migrations.RunPython(install, uninstall)]
