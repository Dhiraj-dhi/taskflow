
export const up = (pgm) => {
	pgm.sql(`
		ALTER TABLE users
		ADD COLUMN role VARCHAR(20)
		NOT NULL DEFAULT 'employee'
		CHECK (role IN ('admin', 'employee'));
		UPDATE users
		SET role = 'admin';
	`);
};

export const down = (pgm) => {
	pgm.dropColumn('users', 'role');
};
