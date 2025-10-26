// const dotenv = require("dotenv");
// dotenv.config();
// const express = require("express");
// const cors = require("cors");

 
// const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');


// const app = express();
// const port = process.env.PORT || 5000;

 
// app.use(cors());
// app.use(express.json());


// const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.g1ry9wo.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;
 
// const client = new MongoClient(uri, {
//   serverApi: {
//     version: ServerApiVersion.v1,
//     strict: true,
//     deprecationErrors: true,
//   }
// });
// async function run() {
//   try {
     
//     await client.connect();

 

//   const database = client.db("");  
   
    

    

 
 



//     // Send a ping to confirm a successful connection
//     await client.db("admin").command({ ping: 1 });
//     console.log("Pinged your deployment. You successfully connected to MongoDB!");
//   } finally {
//     // Ensures that the client will close when you finish/error
//     // await client.close();
//   }
// }
// run().catch(console.dir);
// app.get('/', (req, res) => {
//   res.send('book exchange server is running')
// })

// app.listen(port, () => {
//   console.log(`Book exchange server app listening on port ${port}`)
// })

// backend/index.js
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
dotenv.config();

const { MongoClient, ObjectId, ServerApiVersion } = require("mongodb");

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.g1ry9wo.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;
const client = new MongoClient(uri, { 
    serverApi: { version: ServerApiVersion.v1, strict: true, deprecationErrors: true } 
});

let db, usersCollection, coursesCollection;

async function run() {
    try {
        await client.connect();
        db = client.db("lmsDB");
        usersCollection = db.collection("users");
        coursesCollection = db.collection("courses");

        console.log("MongoDB connected successfully");

        // Ensure some sample courses exist
        const existingCourses = await coursesCollection.find({}).toArray();
        if (existingCourses.length === 0) {
            await coursesCollection.insertMany([
                { 
                    title: "Web Development Fundamentals", 
                    description: "Learn HTML, CSS, JS", 
                    duration: "8 weeks", 
                    level: "Beginner", 
                    students: [],
                    createdAt: new Date()
                },
                { 
                    title: "Advanced JavaScript", 
                    description: "Master JS concepts", 
                    duration: "10 weeks", 
                    level: "Intermediate", 
                    students: [],
                    createdAt: new Date()
                },
                { 
                    title: "Node.js Backend Development", 
                    description: "Build scalable server apps", 
                    duration: "12 weeks", 
                    level: "Advanced", 
                    students: [],
                    createdAt: new Date()
                }
            ]);
            console.log("Sample courses created");
        }

    } catch (error) {
        console.error("Database connection error:", error);
    }
}

run().catch(console.dir);

// ---------------------- Routes ----------------------

// Register
app.post("/api/auth/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;
        
        if (!name || !email || !password) {
            return res.status(400).json({ message: "All fields are required" });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: "Password must be at least 6 characters" });
        }

        const existingUser = await usersCollection.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: "User already exists" });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = { 
            name, 
            email, 
            password: hashedPassword, 
            enrolledCourses: [],
            createdAt: new Date()
        };

        await usersCollection.insertOne(newUser);

        res.status(201).json({ message: "User registered successfully" });
    } catch (error) {
        console.error("Registration error:", error);
        res.status(500).json({ message: "Internal server error" });
    }
});

// Login
app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        const user = await usersCollection.findOne({ email });
        if (!user) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        // Compare password with hashed password
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        res.json({ 
            user: { 
                id: user._id.toString(), 
                name: user.name, 
                email: user.email 
            } 
        });
    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ message: "Internal server error" });
    }
});

// Get all courses
app.get("/api/courses", async (req, res) => {
    try {
        const courses = await coursesCollection.find({}).toArray();
        const formattedCourses = courses.map(course => ({
            id: course._id.toString(),
            title: course.title,
            description: course.description,
            duration: course.duration,
            level: course.level,
            image: course.title.split(" ")[0].toLowerCase()
        }));
        res.json(formattedCourses);
    } catch (error) {
        console.error("Courses fetch error:", error);
        res.status(500).json({ message: "Failed to fetch courses" });
    }
});

// Enroll in course
app.post("/api/courses/enroll", async (req, res) => {
    try {
        const { courseId, userId } = req.body;

        if (!courseId || !userId) {
            return res.status(400).json({ message: "Course ID and User ID are required" });
        }

        // Convert to ObjectId
        const courseObjectId = new ObjectId(courseId);
        const userObjectId = new ObjectId(userId);

        const course = await coursesCollection.findOne({ _id: courseObjectId });
        if (!course) {
            return res.status(404).json({ message: "Course not found" });
        }

        const user = await usersCollection.findOne({ _id: userObjectId });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        // Check if already enrolled (convert both to string for comparison)
        const isAlreadyEnrolled = course.students.some(studentId => 
            studentId.toString() === userId
        );

        if (isAlreadyEnrolled) {
            return res.status(400).json({ message: "Already enrolled in this course" });
        }

        // Add enrollment
        await coursesCollection.updateOne(
            { _id: courseObjectId },
            { $push: { students: userId } }
        );

        await usersCollection.updateOne(
            { _id: userObjectId },
            { $push: { enrolledCourses: courseId } }
        );

        res.json({ message: "Successfully enrolled in the course!" });
    } catch (error) {
        console.error("Enrollment error:", error);
        res.status(500).json({ message: "Enrollment failed. Please try again." });
    }
});

// Root endpoint
app.get("/", (req, res) => {
    res.send("LMS Server is running");
});

app.listen(port, () => {
    console.log(`LMS server listening on port ${port}`);
});