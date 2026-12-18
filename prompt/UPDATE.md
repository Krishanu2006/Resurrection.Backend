The current project directory is a pre existing express server application.The supabase remote db currently has a profiles table.

YOU SHOULD ABSOLUTELY ADHERE TO EVERY RULE IN RULES.md for every prompt in this project.
Testing should be carried out and evaluated based on requests made to remote.Testing should be done with caution due to free tier limits on remote supabase project.All phases mentioned must reflect on remote server.

TOOLS -
1.npx supabase - supabase cli to execute remote db tasks to remote already linked to remote supabase project.

MAIN TASK - Users must be able to create and join teams by sending requests to leader of team .There are two types of events dead space debug(dd) and hackbox(hk).When teams are ready and regoster finally,their status changes to registered from open.Users who create teams are owner , who join some team are member , who have not done any of them are unvalidated and admin users CRUD must not be exposed and will be done thorough code and not application as it will be a management facing user role i will be using to monitor the application.

The following phases must be executed but not before validation from user after planning of each phase:

Eahc phase carries out in the format :
PLAN -> VALIDATION FROM USER (YES or suggested changes which again fallsback to PLAN ) -> EXECUTE

PHASE 1 - Remove the exisiting profiles table from the remote supabase db.The project serves a frontend application which should be removed and the project should completely remain a backend express application.Create new tables according to SCHEMA.md.

PHASE 2 - Create routes required to perform the following tasks : 1. Create user 2. Create team 3. Create team request 4. Join team 5. Delete user - handle cascade deletes if user is a leader of team , if team has members do not let user deletion. 6. Delete team - should happen only when members is 1 , ie, no one else is in the team except for leader 7. Delete team request
8.Update user details (phone number ,email not changeable)
9.Update team details
10.Remove and add members
11.View all open teams
12.Search for team
EXECUTE THE DEPENDENT QUERIES IN TRANSACTIONS.

In the planning stage, give any more tasks which are required for operation.Think of required routes for all user levels and exisiting tasks must be segregated according to user roles.The MAIN TASK is your main objective.

CONSIDER THIS DOCUMENT TO BE THE SOURCE OF TRUTH FOR THE TASKS YOU NEED TO CARRY OUT.

AFTER COMPLETION OF THE ABOVE PHASES , UPDATE README.md.


