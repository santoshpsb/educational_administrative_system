// /backend/controllers/teacherController.js
const Teacher = require("../models/TeacherProfileModel");
const Class = require("../models/SchoolClassModel"); // Ensure Class model is imported
const getNextId = require("../utils/idGeneratorUtilities"); // Utility to generate unique IDs
const {getCurrentAcademicYear } = require("../utils/getCurrentAcademicYear"); // Utility to get academic year

// Controller function to get all active teachers with pagination
exports.getAllTeachers = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = 15;
        const skip = (page - 1) * limit;

        const totalCount = await Teacher.countDocuments({ active: true });

        const teachers = await Teacher.find({ active: true })
            .skip(skip)
            .limit(limit)
            .populate({
                path: "classes",
                select: "class_name section -_id", // Select specific fields and exclude _id
            })
            .lean(); // Use .lean() for faster query results if you don't need Mongoose documents

        // Format the classes array to match frontend expectation
        const formattedTeachers = teachers.map((teacher) => ({
            ...teacher,
            classes: teacher.classes.map((cls) => ({
                class_name: cls.class_name,
                section: cls.section,
            })),
        }));

        res.json({
            teachers: formattedTeachers,
            totalCount,
            currentPage: page,
            hasMore: skip + formattedTeachers.length < totalCount,
        });
    } catch (error) {
        console.error("Error fetching teachers:", error);
        res.status(500).json({ error: "Failed to fetch teachers" });
    }
};

// Controller function to search teachers by ID or Name
exports.searchTeachers = async (req, res) => {
    const { type, query, page = 1, limit = 15 } = req.query;

    if (!type || !query) {
        return res.status(400).json({ error: "Type and query are required" });
    }

    try {
        const filter = { active: true }; // Only search active teachers

        if (type === "id") {
            filter.teacherId = { $regex: query, $options: "i" }; // Case-insensitive regex search for ID
        } else if (type === "name") {
            filter.teacherName = { $regex: query, $options: "i" }; // Case-insensitive regex search for name
        } else {
            return res
                .status(400)
                .json({ error: "Invalid type. Must be 'id' or 'name'" });
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const teachers = await Teacher.find(filter)
            .skip(skip)
            .limit(parseInt(limit))
            .populate({
                path: "classes",
                select: "class_name section -_id", // Populate classes with specific fields
            })
            .lean(); // Use .lean()

        const totalCount = await Teacher.countDocuments(filter);

        // Format the classes array to match frontend expectation
        const formattedTeachers = teachers.map((teacher) => ({
            ...teacher,
            classes: teacher.classes.map((cls) => ({
                class_name: cls.class_name,
                section: cls.section,
            })),
        }));

        res.json({
            teachers: formattedTeachers,
            totalCount,
            hasMore: skip + formattedTeachers.length < totalCount,
        });
    } catch (err) {
        console.error("Teacher search error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

// Controller function to add a new teacher
exports.addTeacher = async (req, res) => {
    try {
        // Use the utility function to get the current academic year
        const academicYear = getCurrentAcademicYear();
        const yearPrefix = String(academicYear).slice(-2); // Get last two digits for prefix

        const teacherPrefix = `${yearPrefix}T`; // e.g., "25T" for academic year 2025

        // Generate a unique teacher ID using the utility
        const teacherId = await getNextId(teacherPrefix);

        const {
            teacherName,
            gender,
            email,
            education,
            phone,
            emergency,
            fixedSalary,
            classes = [], // Default to empty array if not provided
        } = req.body;

        // Deduplicate class IDs received from the frontend
        const uniqueClassIds = [...new Set(classes)];

        // Fetch class _ids from the Class collection based on the class_id strings
        const classDocs = await Class.find({ class_id: { $in: uniqueClassIds } });

        // Validate that all provided class_id strings correspond to actual classes
        if (classDocs.length !== uniqueClassIds.length) {
            return res
                .status(400)
                .json({ error: "One or more class_id values are invalid." });
        }

        // Map the found class documents to their ObjectIds
        const classObjectIds = classDocs.map((cls) => cls._id);

        // Construct the payload for the new teacher
        const payload = {
            teacherId,
            teacherName,
            gender,
            email,
            education,
            phone,
            emergency,
            fixedSalary: fixedSalary !== undefined ? fixedSalary : null, // Set to null if not provided
            active: true, // Teachers are active by default upon creation
            classes: classObjectIds, // Assign class ObjectIds
        };


        const teacher = new Teacher(payload);
        await teacher.save(); // Save the new teacher to the database

        res.status(201).json({ message: "Teacher added successfully", teacher });
    } catch (error) {
        console.error("Error creating teacher:", error);
        // Respond with a 400 status for validation errors or other client-side issues
        res.status(400).json({ error: error.message || "Failed to add teacher" });
    }
};

// Controller function to update an existing teacher
exports.updateTeacher = async (req, res) => {
    try {
        const teacherDbId = req.params.id; // This is the MongoDB _id from the URL parameter
        const { classes, ...otherFields } = req.body; // Destructure classes and get other fields

        const updatePayload = {
            ...otherFields, // Includes teacherName, gender, email, etc.
        };

        // Handle class update only if 'classes' array is provided in the request body
        if (classes && Array.isArray(classes)) {
            // Find the MongoDB _ids for the provided class_id strings
            const classObjectIds = await Promise.all(
                [...new Set(classes)].map(async (classIdString) => { // Deduplicate and map
                    const cls = await Class.findOne({ class_id: classIdString });
                    if (!cls) {
                        // If a class ID string doesn't match a class, throw an error
                        throw new Error(`Class not found for ID: ${classIdString}`);
                    }
                    return cls._id; // Return the MongoDB ObjectId
                })
            );
            updatePayload.classes = classObjectIds; // Add the array of ObjectIds to the payload
        }

        // Find and update the teacher by their MongoDB _id
        const updatedTeacher = await Teacher.findByIdAndUpdate(
            teacherDbId,
            updatePayload,
            { new: true, runValidators: true } // 'new: true' returns the updated document; 'runValidators: true' runs schema validators on update
        );

        if (!updatedTeacher) {
            return res.status(404).json({ error: "Teacher not found" });
        }

        res.json({
            message: "Teacher updated successfully",
            teacher: updatedTeacher,
        });
    } catch (error) {
        console.error("Error updating teacher:", error);
        // Send a 400 for validation errors or 500 for other server errors
        res.status(error.message.includes("Class not found") ? 400 : 500).json({
            error: error.message || "Internal server error",
        });
    }
};

// Controller function to soft delete (deactivate) a teacher
exports.deleteTeacher = async (req, res) => {
    try {
        const teacherDbId = req.params.id; // This is the MongoDB _id from the URL parameter

        // Find the teacher by ID and set 'active' to false
        const updatedTeacher = await Teacher.findByIdAndUpdate(
            teacherDbId,
            { active: false },
            { new: true } // Return the updated document
        );

        if (!updatedTeacher) {
            return res.status(404).json({ error: "Teacher not found" });
        }

        res.json({ message: "Teacher marked as inactive", teacher: updatedTeacher });
    } catch (error) {
        console.error("Error deactivating teacher:", error);
        res.status(500).json({ error: error.message || "Internal server error" });
    }
};
