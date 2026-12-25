/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * Automatically update tasks.updated_at before every task update.
 */
export const up = (pgm) => {
    pgm.createFunction(
        'update_updated_at_column',
        [],
        {
            returns: 'trigger',
            language: 'plpgsql',
        },
        `
        BEGIN
            NEW.updated_at = NOW();
            RETURN NEW;
        END;
        `
    );

    pgm.createTrigger('tasks', 'tasks_updated_at_trigger', {
        when: 'BEFORE',
        operation: 'UPDATE',
        level: 'ROW',
        function: 'update_updated_at_column',
    });
};

/**
 * Remove the trigger and function.
 */
export const down = (pgm) => {
    pgm.dropTrigger('tasks', 'tasks_updated_at_trigger');
    pgm.dropFunction('update_updated_at_column', []);
};